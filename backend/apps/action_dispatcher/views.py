"""
Action Dispatcher Views
Dynamically dispatches actions to functions in ozelbutonolustur.py
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from django.conf import settings
from apps.database_manager.router import set_db_for_request, ensure_database_loaded
from apps.metadata.models import ButtonMetadata
from .models import ActionLog
import time
import importlib
import sys
import os


def get_function_from_ozelbutonolustur(function_name):
    """
    Dynamically import and return a function from ozelbutonolustur.py

    Args:
        function_name (str): Name of the function to import

    Returns:
        function: The function object, or None if not found
    """
    try:
        # Add backend directory to Python path if not already there
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)

        # Import ozelbutonolustur module
        import ozelbutonolustur

        # Reload to get latest changes
        importlib.reload(ozelbutonolustur)

        # Get the function using getattr
        if hasattr(ozelbutonolustur, function_name):
            return getattr(ozelbutonolustur, function_name)

        return None
    except Exception as e:
        print(f"Error importing function {function_name}: {e}")
        return None


@api_view(['POST'])
@permission_classes([AllowAny])  # Changed to AllowAny for development
def dispatch_action(request):
    """
    Dispatch an action to the appropriate function in ozelbutonolustur.py

    POST /api/actions/dispatch/
    Body:
    {
        "table_name": "invoices",
        "button_name": "approve",
        "row_id": 123,  # or [123, 456, 789] for bulk actions
        "params": {
            "reason": "...",
            "email": "...",
            ...
        }
    }

    Returns:
    {
        "status": "success" | "error",
        "message": "...",
        "data": {...}
    }
    """
    start_time = time.time()

    # Extract request data
    table_name = request.data.get('table_name')
    button_name = request.data.get('button_name')
    row_id = request.data.get('row_id')
    params = request.data.get('params', {})

    # Validate required fields
    if not all([table_name, button_name, row_id is not None]):
        return Response({
            'status': 'error',
            'message': 'Missing required fields: table_name, button_name, row_id'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Get button metadata to find function name
    try:
        button = ButtonMetadata.objects.get(
            table__table_name=table_name,
            button_name=button_name
        )
    except ButtonMetadata.DoesNotExist:
        return Response({
            'status': 'error',
            'message': f'Button {button_name} not found for table {table_name}'
        }, status=status.HTTP_404_NOT_FOUND)

    function_name = button.function_name
    db_alias = button.table.database_alias

    # Ensure database is loaded
    if db_alias != 'default':
        if not ensure_database_loaded(db_alias):
            return Response({
                'status': 'error',
                'message': f'Database {db_alias} not available'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        set_db_for_request(db_alias)

    # Create action log
    action_log = ActionLog.objects.create(
        user=request.user if request.user.is_authenticated else None,
        function_name=function_name,
        table_name=table_name,
        row_id=str(row_id),
        request_data={
            'button_name': button_name,
            'params': params
        },
        status='pending'
    )

    try:
        # Prepare request data for function
        request_data = {
            'user': request.user if request.user.is_authenticated else None,
            'params': params,
            'table_name': table_name,
            'button_name': button_name,
            'data_table_name': button.data_table.table_name if button.data_table else None,
            'button': button  # Pass button metadata for accessing data_table, target_column, etc.
        }

        # Execute multiple actions sequentially based on button_action_types
        result = {'status': 'success', 'message': 'Actions executed successfully', 'data': {}}
        action_types = button.button_action_types or []

        print(f"\n🎯 EXECUTING MULTIPLE ACTIONS:")
        print(f"   Action types: {action_types}")

        # 1. Execute change_status if present
        if 'change_status' in action_types:
            print(f"   ⏳ Executing: change_status")
            func = get_function_from_ozelbutonolustur('system_change_status')
            if func:
                change_status_result = func(row_id, request_data, db_alias)
                if change_status_result.get('status') == 'error':
                    result = change_status_result  # Return error immediately
                else:
                    result['message'] = change_status_result.get('message', '')
                    if change_status_result.get('data'):
                        result['data'].update(change_status_result['data'])
                print(f"   ✅ change_status: {change_status_result.get('status')}")

        # 2. Execute delete_record if present and previous action succeeded
        if result.get('status') == 'success' and 'delete_record' in action_types:
            print(f"   ⏳ Executing: delete_record")
            func = get_function_from_ozelbutonolustur('system_delete_record')
            if func:
                delete_result = func(row_id, request_data, db_alias)
                if delete_result.get('status') == 'error':
                    result = delete_result
                else:
                    result['message'] = delete_result.get('message', '')
                    if delete_result.get('data'):
                        result['data'].update(delete_result['data'])
                print(f"   ✅ delete_record: {delete_result.get('status')}")

        # 3. Execute confirm_dropdown if present and previous action succeeded
        if result.get('status') == 'success' and 'confirm_dropdown' in action_types:
            print(f"   ⏳ Executing: confirm_dropdown")
            func = get_function_from_ozelbutonolustur('system_confirm_dropdown')
            if func:
                confirm_result = func(row_id, request_data, db_alias)
                if confirm_result.get('status') == 'error':
                    result = confirm_result  # Return error immediately
                else:
                    # Append message
                    if result['message']:
                        result['message'] += ' | ' + confirm_result.get('message', '')
                    else:
                        result['message'] = confirm_result.get('message', '')
                    if confirm_result.get('data'):
                        result['data'].update(confirm_result['data'])
                print(f"   ✅ confirm_dropdown: {confirm_result.get('status')}")

        # 4. Execute open_pdf if present and previous action succeeded
        if result.get('status') == 'success' and 'open_pdf' in action_types:
            print(f"   ⏳ Executing: open_pdf")
            func = get_function_from_ozelbutonolustur('system_open_pdf')
            if func:
                open_pdf_result = func(row_id, request_data, db_alias)
                if open_pdf_result.get('status') == 'error':
                    result = open_pdf_result  # Return error immediately
                else:
                    # Append message
                    if result['message']:
                        result['message'] += ' | ' + open_pdf_result.get('message', '')
                    else:
                        result['message'] = open_pdf_result.get('message', '')
                    if open_pdf_result.get('data'):
                        result['data'].update(open_pdf_result['data'])
                print(f"   ✅ open_pdf: {open_pdf_result.get('status')}")

        # 5. Execute default function if present and previous actions succeeded
        if result.get('status') == 'success' and 'default' in action_types and function_name:
            print(f"   ⏳ Executing: {function_name}")
            func = get_function_from_ozelbutonolustur(function_name)
            if func:
                default_result = func(row_id, request_data, db_alias)
                if default_result.get('status') == 'error':
                    result = default_result  # Return error immediately
                else:
                    if result['message']:
                        result['message'] += ' | ' + default_result.get('message', '')
                    else:
                        result['message'] = default_result.get('message', '')
                    if default_result.get('data'):
                        result['data'].update(default_result['data'])
                print(f"   ✅ {function_name}: {default_result.get('status')}")

        # DEBUG: Print result
        print(f"\n🐛 DEBUG ACTION RESULT:")
        print(f"   Result: {result}")
        print(f"   Result type: {type(result)}")
        print(f"   Status: {result.get('status') if isinstance(result, dict) else 'NOT A DICT'}")
        print(f"   Row ID: {row_id}")

        # Handle multiple actions: If primary action succeeded, execute secondary actions
        if result.get('status') == 'success' and button.button_action_types:
            # Check if open_dialog is one of the actions
            if 'open_dialog' in button.button_action_types:
                # Add dialog information to result
                if not result.get('data'):
                    result['data'] = {}
                result['data']['open_dialog'] = True
                result['data']['dialog_id'] = button.dialog_id
                result['data']['dialog_title'] = button.dialog_title
                result['data']['dialog_config'] = button.dialog_config
                print(f"   ✅ Secondary action: open_dialog added to response")

        # Handle button-triggered auto_timestamp columns (if action was successful)
        if result.get('status') == 'success' and row_id:
            from datetime import datetime
            from apps.metadata.models import ColumnMetadata

            print(f"\n🔍 BUTTON-TRIGGERED TIMESTAMP CHECK (action_dispatcher):")
            print(f"   Button: {button_name} (ID: {button.id})")
            print(f"   Table: {table_name}")
            print(f"   Row ID: {row_id}")

            # Find columns that should be updated when this button is pressed
            button_triggered_columns = ColumnMetadata.objects.filter(
                table=button.table,
                data_source='auto_timestamp',
                auto_timestamp_on_button=True,
                auto_timestamp_button=button
            )

            print(f"   📋 Found {button_triggered_columns.count()} button-triggered timestamp columns")

            if button_triggered_columns.exists():
                from django.db import connections

                # Determine actual DB table (support shared tables)
                if button.table.shared_table_group:
                    actual_db_table = button.table.shared_table_group.shared_db_table_name
                else:
                    actual_db_table = button.table.table_name

                # Build UPDATE query for timestamps
                timestamp_updates = {}
                for col in button_triggered_columns:
                    format_str = col.timestamp_format or '%d/%m/%Y %H:%M:%S'
                    current_time = datetime.now().strftime(format_str)
                    timestamp_updates[col.column_name] = current_time
                    print(f"   ✅ BUTTON-TRIGGERED TIMESTAMP: {col.column_name} = {current_time}")

                if timestamp_updates:
                    set_clause = ', '.join([f"{col} = %s" for col in timestamp_updates.keys()])
                    values = list(timestamp_updates.values())
                    values.append(row_id)

                    query = f"UPDATE {actual_db_table} SET {set_clause} WHERE id = %s"

                    with connections[db_alias].cursor() as cursor:
                        cursor.execute(query, values)

                    # Commit and close
                    connections[db_alias].commit()
                    connections[db_alias].close()
                    print(f"   💾 Timestamp columns updated successfully!")

            # Check for auto_trigger_timestamp
            if button.auto_trigger_timestamp and button.auto_trigger_column and row_id:
                from django.db import connections

                print(f"\n🔍 AUTO TRIGGER TIMESTAMP (action_dispatcher):")
                print(f"   Column: {button.auto_trigger_column}")

                # Get column metadata to determine proper format based on data type
                try:
                    # Use data_table if specified, otherwise use table
                    target_table_for_column = button.data_table if button.data_table else button.table
                    target_column_meta = ColumnMetadata.objects.get(
                        table=target_table_for_column,
                        column_name=button.auto_trigger_column
                    )

                    # Determine format based on column data_type
                    if target_column_meta.data_type == 'date':
                        format_str = '%Y-%m-%d'
                        print(f"   Column type: date → Format: YYYY-MM-DD")
                    elif target_column_meta.data_type == 'time':
                        format_str = '%H:%M:%S'
                        print(f"   Column type: time → Format: HH:MM:SS")
                    else:  # datetime
                        format_str = '%Y-%m-%d %H:%M:%S'
                        print(f"   Column type: datetime → Format: YYYY-MM-DD HH:MM:SS")

                    current_time = datetime.now().strftime(format_str)

                    # Determine actual DB table
                    if button.data_table:
                        target_table = button.data_table
                        if target_table.shared_table_group:
                            actual_db_table = target_table.shared_table_group.shared_db_table_name
                        else:
                            actual_db_table = target_table.table_name
                    elif button.table.shared_table_group:
                        actual_db_table = button.table.shared_table_group.shared_db_table_name
                    else:
                        actual_db_table = button.table.table_name

                    print(f"   Target table: {actual_db_table}")
                    print(f"   Value: {current_time}")

                    # Execute UPDATE
                    query = f"UPDATE {actual_db_table} SET {button.auto_trigger_column} = %s WHERE id = %s"
                    with connections[db_alias].cursor() as cursor:
                        cursor.execute(query, [current_time, row_id])

                    connections[db_alias].commit()
                    connections[db_alias].close()
                    print(f"   ✅ AUTO TRIGGER: {button.auto_trigger_column} = {current_time}\n")

                except ColumnMetadata.DoesNotExist:
                    print(f"   ❌ Column {button.auto_trigger_column} not found in table metadata")
                except Exception as e:
                    print(f"   ❌ Error in auto trigger: {str(e)}")

        # Update action log
        execution_time = time.time() - start_time
        action_log.response_data = result
        action_log.status = result.get('status', 'success')
        action_log.execution_time = execution_time

        if result.get('status') == 'error':
            action_log.error_message = result.get('message', 'Unknown error')

        action_log.save()

        return Response(result)

    except Exception as e:
        # Log error
        execution_time = time.time() - start_time
        action_log.status = 'error'
        action_log.error_message = str(e)
        action_log.execution_time = execution_time
        action_log.response_data = {'error': str(e)}
        action_log.save()

        return Response({
            'status': 'error',
            'message': f'Action execution failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([AllowAny])  # Changed to AllowAny for development
def list_available_functions(request):
    """
    List all available functions in ozelbutonolustur.py

    GET /api/actions/functions/
    """
    try:
        import ozelbutonolustur
        importlib.reload(ozelbutonolustur)

        if hasattr(ozelbutonolustur, 'get_available_functions'):
            functions = ozelbutonolustur.get_available_functions()
            return Response({
                'status': 'success',
                'functions': functions
            })
        else:
            # Fallback: list all functions
            import inspect
            functions = {}
            for name, obj in inspect.getmembers(ozelbutonolustur):
                if inspect.isfunction(obj) and not name.startswith('_'):
                    functions[name] = {
                        'name': name,
                        'doc': obj.__doc__.strip() if obj.__doc__ else 'No description'
                    }

            return Response({
                'status': 'success',
                'functions': functions
            })

    except Exception as e:
        return Response({
            'status': 'error',
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
