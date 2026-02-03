"""
Metadata Engine Views
Serves table schemas and data based on metadata configuration
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, permission_classes, parser_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.db import connections
from django.db.models import Count, Avg, Q
from django.core.paginator import Paginator
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal
from apps.database_manager.router import set_db_for_request, ensure_database_loaded

logger = logging.getLogger(__name__)
from .models import (
    TableMetadata, ColumnMetadata, ButtonMetadata, DialogMetadata,
    ActionMapping, CalculationRule, ConditionalRule, ActionLog, ErrorLog, Integration, AppCustomization,
    FieldMetadata, SharedTableGroup, ColumnOverride, ReportMetadata, ReportJoin, ReportParameter,
    DialogRecordMatch, TableMatchingConfig, TableMatchingRule, TableMatchingLog,
    PopupMetadata, PopupHistory, PDFTemplate, TableRelationship
)
from .serializers import (
    TableMetadataSerializer,
    TableMetadataListSerializer,
    ColumnMetadataSerializer,
    ButtonMetadataSerializer,
    DialogMetadataSerializer,
    ActionMappingSerializer,
    CalculationRuleSerializer,
    ConditionalRuleSerializer,
    ActionLogSerializer,
    ErrorLogSerializer,
    ErrorLogUserSerializer,
    IntegrationSerializer,
    AppCustomizationSerializer,
    FieldMetadataSerializer,
    FieldMetadataListSerializer,
    SharedTableGroupSerializer,
    ColumnOverrideSerializer,
    ReportMetadataSerializer,
    ReportMetadataListSerializer,
    ReportJoinSerializer,
    ReportParameterSerializer,
    DialogRecordMatchSerializer,
    TableMatchingConfigSerializer,
    TableMatchingConfigListSerializer,
    TableMatchingRuleSerializer,
    TableMatchingLogSerializer,
    PopupMetadataSerializer,
    PopupMetadataListSerializer,
    PopupHistorySerializer,
    PDFTemplateSerializer,
    TableRelationshipSerializer,
    TableRelationshipListSerializer
)
from .services import IntegrationService
from .reactive_engine import ReactiveEngine


class TableMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing table metadata and data.
    Provides schema information and actual table data based on metadata.
    Supports CRUD operations on metadata.
    """
    queryset = TableMetadata.objects.all()
    permission_classes = [AllowAny]  # Changed to AllowAny for development
    lookup_field = 'table_name'

    def get_object(self):
        """Allow lookup by both table_name and ID"""
        lookup_value = self.kwargs.get(self.lookup_field)

        # Try to lookup by ID if the value is numeric
        if lookup_value and lookup_value.isdigit():
            return TableMetadata.objects.get(id=int(lookup_value))

        # Otherwise use table_name
        return TableMetadata.objects.get(table_name=lookup_value)

    def get_serializer_class(self):
        if self.action == 'list':
            return TableMetadataListSerializer
        return TableMetadataSerializer

    def get_queryset(self):
        """Filter tables based on display_location for sidebar"""
        queryset = TableMetadata.objects.all()

        # Check if request wants only sidebar tables (default for list view)
        if self.action == 'list':
            # By default, only show 'page' tables in list (sidebar)
            # Frontend can override with ?display_location=dialog_only or ?display_location=all
            display_location = self.request.query_params.get('display_location', 'page')
            if display_location == 'page':
                queryset = queryset.filter(display_location='page')
            elif display_location == 'dialog_only':
                queryset = queryset.filter(display_location='dialog_only')
            # If display_location='all', return all tables

        # Filter by parent_table (for fetching child tables of a specific parent)
        parent_table_id = self.request.query_params.get('parent_table')
        if parent_table_id:
            queryset = queryset.filter(parent_table_id=parent_table_id)

        return queryset

    def update(self, request, *args, **kwargs):
        """Override update to allow partial updates and handle column updates"""
        partial = kwargs.pop('partial', True)  # Default to partial update
        instance = self.get_object()

        # Handle column updates if provided
        columns_data = request.data.get('columns', None)

        # Update table metadata
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        # Process column updates/deletes
        if columns_data is not None:
            from .models import ColumnMetadata

            print(f"\n📝 Updating columns for table: {instance.table_name}")
            print(f"   Columns in request: {len(columns_data)}")

            # Get existing column IDs
            existing_columns = ColumnMetadata.objects.filter(table=instance)
            existing_ids = set(existing_columns.values_list('id', flat=True))
            incoming_ids = set(col.get('id') for col in columns_data if col.get('id'))

            # Delete columns that are not in incoming data
            columns_to_delete = existing_ids - incoming_ids
            if columns_to_delete:
                print(f"   🗑️ Deleting {len(columns_to_delete)} columns: {columns_to_delete}")
                ColumnMetadata.objects.filter(id__in=columns_to_delete).delete()

            # Update or create columns
            for col_data in columns_data:
                col_id = col_data.get('id')

                if col_id:
                    # Update existing column
                    try:
                        column = ColumnMetadata.objects.get(id=col_id, table=instance)
                        for field, value in col_data.items():
                            # Skip id and table fields (table shouldn't change)
                            if field not in ['id', 'table']:
                                setattr(column, field, value)
                        column.save()
                        print(f"   ✅ Updated column: {column.column_name}")
                    except ColumnMetadata.DoesNotExist:
                        print(f"   ⚠️ Column {col_id} not found, skipping")
                else:
                    # Create new column
                    col_data_copy = col_data.copy()
                    col_data_copy['table'] = instance  # Use instance, not ID
                    # Remove 'id' if present (shouldn't be for new columns)
                    col_data_copy.pop('id', None)
                    column = ColumnMetadata.objects.create(**col_data_copy)
                    print(f"   ✅ Created new column: {column.column_name}")

        if getattr(instance, '_prefetched_objects_cache', None):
            instance._prefetched_objects_cache = {}

        return Response(serializer.data)

    def retrieve(self, request, *args, **kwargs):
        """
        Custom retrieve to handle shared tables properly.
        For shared tables, include all shared group columns with overrides applied.
        """
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        data = serializer.data

        # If this is a child table, use parent's columns
        if instance.is_child and instance.parent_table:
            from .models import ColumnOverride

            # Get parent table's columns
            parent_table = instance.parent_table
            base_columns = parent_table.columns.all().order_by('order')

            if not base_columns.exists():
                # No columns in parent
                data['columns'] = []
                data['is_child'] = True
                data['parent_table_name'] = parent_table.table_name
                data['actual_db_table'] = parent_table.table_name
                return Response(data)

            enhanced_columns = []
            for col in base_columns:
                col_data = {
                    'id': col.id,
                    'column_name': col.column_name,
                    'display_name': col.display_name,
                    'data_type': col.data_type,
                    'input_type': col.input_type,
                    'is_visible_in_table': col.is_visible_in_table,
                    'is_visible_in_form': col.is_visible_in_form,
                    'is_required': col.is_required,
                    'is_sortable': col.is_sortable,
                    'is_filterable': col.is_filterable,
                    'is_editable': True,  # Default
                    'max_length': col.max_length,
                    'order': col.order,
                    'data_source': col.data_source,
                    'is_dropdown': col.is_dropdown,
                    'dropdown_options': col.dropdown_options,
                    'is_status_column': col.is_status_column,
                    'status_options': col.status_options,
                }

                # Check if there's an override for this table
                override = ColumnOverride.objects.filter(
                    table=instance,
                    column=col
                ).first()

                if override:
                    # Apply overrides (only if not None)
                    if override.is_visible_in_table is not None:
                        col_data['is_visible_in_table'] = override.is_visible_in_table
                    if override.is_visible_in_form is not None:
                        col_data['is_visible_in_form'] = override.is_visible_in_form
                    if override.is_editable is not None:
                        col_data['is_editable'] = override.is_editable
                    if override.display_name_override:
                        col_data['display_name'] = override.display_name_override

                    col_data['has_override'] = True
                    col_data['override_id'] = override.id
                else:
                    col_data['has_override'] = False
                    col_data['override_id'] = None

                enhanced_columns.append(col_data)

            # Replace columns in response
            data['columns'] = enhanced_columns
            data['is_child'] = True
            data['parent_table_name'] = parent_table.table_name
            data['actual_db_table'] = parent_table.table_name
        else:
            data['is_child'] = False
            data['is_parent'] = instance.is_parent
            data['actual_db_table'] = instance.table_name

        return Response(data)

    def destroy(self, request, *args, **kwargs):
        """
        Delete table metadata and optionally the physical database table.
        DELETE /api/metadata/tables/{table_name}/

        Query params:
        - delete_db_table: 'true' to also delete the physical database table (default: true)
        """
        import logging
        logger = logging.getLogger(__name__)

        instance = self.get_object()
        table_name = instance.table_name
        database_alias = instance.database_alias

        # By default, delete the physical table (user requested this behavior)
        delete_db_table = request.query_params.get('delete_db_table', 'true').lower() == 'true'

        try:
            # Delete physical database table if not a child table and delete_db_table is True
            if delete_db_table and not instance.is_child:
                try:
                    with connections[database_alias].cursor() as cursor:
                        cursor.execute(f'DROP TABLE IF EXISTS {table_name}')
                        logger.info(f"✅ Deleted physical database table: {table_name}")
                except Exception as e:
                    logger.warning(f"⚠️ Could not delete physical table {table_name}: {e}")
                    # Don't fail the whole operation if table deletion fails

            # Delete the metadata (cascade will delete columns, buttons, etc.)
            instance.delete()
            logger.info(f"✅ Deleted table metadata: {table_name}")

            return Response(
                {
                    'status': 'success',
                    'message': f'Tablo {table_name} başarıyla silindi' + (' (veri tabanı tablosu dahil)' if delete_db_table and not instance.is_child else '')
                },
                status=status.HTTP_204_NO_CONTENT
            )

        except Exception as e:
            logger.error(f"❌ Failed to delete table {table_name}: {e}")
            return Response(
                {
                    'status': 'error',
                    'message': f'Tablo silme hatası: {str(e)}'
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def schema(self, request, table_name=None):
        """
        Get complete schema for a table.
        For child tables, returns parent's columns.
        GET /api/metadata/tables/{table_name}/schema/
        """
        try:
            table_meta = self.get_object()
            serializer = TableMetadataSerializer(table_meta)
            data = serializer.data

            # If this is a child table, use parent's columns (same logic as retrieve)
            if table_meta.is_child and table_meta.parent_table:
                from .models import ColumnOverride

                # Get parent table's columns
                parent_table = table_meta.parent_table
                base_columns = parent_table.columns.all().order_by('order')

                if not base_columns.exists():
                    # No columns in parent
                    data['columns'] = []
                    data['is_child'] = True
                    data['parent_table_name'] = parent_table.table_name
                    data['actual_db_table'] = parent_table.table_name
                    return Response(data)

                enhanced_columns = []
                for col in base_columns:
                    col_data = {
                        'id': col.id,
                        'column_name': col.column_name,
                        'display_name': col.display_name,
                        'data_type': col.data_type,
                        'input_type': col.input_type,
                        'is_visible_in_table': col.is_visible_in_table,
                        'is_visible_in_form': col.is_visible_in_form,
                        'is_required': col.is_required,
                        'is_sortable': col.is_sortable,
                        'is_filterable': col.is_filterable,
                        'is_editable': True,
                        'max_length': col.max_length,
                        'order': col.order,
                        'data_source': col.data_source,
                        'is_dropdown': col.is_dropdown,
                        'dropdown_options': col.dropdown_options,
                        'is_status_column': col.is_status_column,
                        'status_options': col.status_options,
                    }

                    # Check if there's an override for this table
                    override = ColumnOverride.objects.filter(
                        table=table_meta,
                        column=col
                    ).first()

                    if override:
                        # Apply overrides
                        if override.is_visible_in_table is not None:
                            col_data['is_visible_in_table'] = override.is_visible_in_table
                        if override.is_visible_in_form is not None:
                            col_data['is_visible_in_form'] = override.is_visible_in_form
                        if override.is_editable is not None:
                            col_data['is_editable'] = override.is_editable
                        if override.display_name_override:
                            col_data['display_name'] = override.display_name_override

                        col_data['has_override'] = True
                        col_data['override_id'] = override.id
                    else:
                        col_data['has_override'] = False
                        col_data['override_id'] = None

                    enhanced_columns.append(col_data)

                # Replace columns in response
                data['columns'] = enhanced_columns
                data['is_child'] = True
                data['parent_table_name'] = parent_table.table_name
                data['actual_db_table'] = parent_table.table_name
            else:
                data['is_child'] = False
                data['is_parent'] = table_meta.is_parent
                data['actual_db_table'] = table_meta.table_name

            return Response(data)
        except TableMetadata.DoesNotExist:
            return Response(
                {'error': f'Table {table_name} not found'},
                status=status.HTTP_404_NOT_FOUND
            )

    @action(detail=True, methods=['post'], url_path='add-shared-column')
    def add_shared_column(self, request, table_name=None):
        """
        Add a new column to a shared table group.
        POST /api/metadata/tables/{table_name}/add-shared-column/

        Body:
        {
            "column_name": "evrak_dosyasi",
            "display_name": "Evrak Dosyası",
            "data_type": "string",
            "input_type": "text",
            "is_visible_in_table": true,
            "is_visible_in_form": true,
            ...
        }
        """
        from django.db import connections

        table_meta = self.get_object()

        # Check if this is a shared table
        if not table_meta.shared_table_group:
            return Response(
                {'error': 'This is not a shared table'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get column data from request
        column_data = request.data
        column_name = column_data.get('column_name')

        if not column_name:
            return Response(
                {'error': 'column_name is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Create new column in metadata (in shared group's parent table)
            # Find the parent table (first table in shared group)
            shared_group = table_meta.shared_table_group
            parent_table = shared_group.tables.first()

            # Create ColumnMetadata
            new_column = ColumnMetadata.objects.create(
                table=parent_table,
                column_name=column_name,
                display_name=column_data.get('display_name', column_name),
                data_type=column_data.get('data_type', 'string'),
                input_type=column_data.get('input_type', 'text'),
                is_visible_in_table=column_data.get('is_visible_in_table', True),
                is_visible_in_form=column_data.get('is_visible_in_form', True),
                is_required=column_data.get('is_required', False),
                is_sortable=column_data.get('is_sortable', True),
                is_filterable=column_data.get('is_filterable', True),
                max_length=column_data.get('max_length'),
                order=parent_table.columns.count(),
                data_source=column_data.get('data_source', 'manual'),
            )

            # Add column to physical database table
            db_alias = shared_group.database_alias
            actual_db_table = shared_group.shared_db_table_name

            # Map data_type to SQL type
            sql_type_map = {
                'string': 'TEXT',
                'number': 'INTEGER',
                'datetime': 'TIMESTAMP',
                'boolean': 'BOOLEAN',
            }
            sql_type = sql_type_map.get(new_column.data_type, 'TEXT')

            # Execute ALTER TABLE
            with connections[db_alias].cursor() as cursor:
                alter_sql = f"ALTER TABLE {actual_db_table} ADD COLUMN {column_name} {sql_type}"
                cursor.execute(alter_sql)

            return Response({
                'status': 'success',
                'message': f'Column {column_name} added successfully',
                'column_id': new_column.id
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], url_path='update-column-visibility')
    def update_column_visibility(self, request, table_name=None):
        """
        Update column visibility for a specific table.

        For shared tables:
        - If update_base=true, updates the base ColumnMetadata (affects all tables)
        - Otherwise, creates/updates ColumnOverride (affects only this table)

        POST /api/metadata/tables/{table_name}/update-column-visibility/

        Body:
        {
            "column_id": 67,
            "is_visible_in_table": false,
            "is_visible_in_form": true,
            "is_editable": true,
            "display_name_override": "Custom Name",
            "update_base": true  // For shared tables: update base metadata instead of override
        }
        """
        from .models import ColumnOverride

        table_meta = self.get_object()
        column_id = request.data.get('column_id')
        update_base = request.data.get('update_base', False)

        if not column_id:
            return Response(
                {'error': 'column_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            column = ColumnMetadata.objects.get(id=column_id)

            # For shared tables, if update_base=true, update the base metadata
            if table_meta.shared_table_group and update_base:
                # Update base column metadata (affects all tables in the group)
                if 'is_visible_in_table' in request.data:
                    column.is_visible_in_table = request.data['is_visible_in_table']
                if 'is_visible_in_form' in request.data:
                    column.is_visible_in_form = request.data['is_visible_in_form']
                if 'display_name' in request.data:
                    column.display_name = request.data['display_name']

                column.save()

                return Response({
                    'status': 'success',
                    'message': 'Base column metadata updated (affects all tables in group)',
                    'column_id': column.id,
                    'updated_base': True
                })
            else:
                # Create/update override (table-specific)
                override, created = ColumnOverride.objects.get_or_create(
                    table=table_meta,
                    column=column
                )

                # Update fields (only if provided in request)
                if 'is_visible_in_table' in request.data:
                    override.is_visible_in_table = request.data['is_visible_in_table']
                if 'is_visible_in_form' in request.data:
                    override.is_visible_in_form = request.data['is_visible_in_form']
                if 'is_editable' in request.data:
                    override.is_editable = request.data['is_editable']
                if 'display_name_override' in request.data:
                    override.display_name_override = request.data['display_name_override']

                override.save()

                return Response({
                    'status': 'success',
                    'message': 'Column override updated (affects only this table)',
                    'override_id': override.id,
                    'created': created,
                    'updated_base': False
                })

        except ColumnMetadata.DoesNotExist:
            return Response(
                {'error': 'Column not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], url_path='delete-column')
    def delete_column(self, request, table_name=None):
        """
        Delete a column from a shared table group.
        POST /api/metadata/tables/{table_name}/delete-column/

        Body:
        {
            "column_id": 67
        }

        WARNING: This will:
        1. Drop the column from the physical database table
        2. Delete the ColumnMetadata
        3. Delete all related ColumnOverrides
        """
        from django.db import connections
        from .models import ColumnOverride

        table_meta = self.get_object()

        # Check if this is a shared table
        if not table_meta.shared_table_group:
            return Response(
                {'error': 'This is not a shared table'},
                status=status.HTTP_400_BAD_REQUEST
            )

        column_id = request.data.get('column_id')
        if not column_id:
            return Response(
                {'error': 'column_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            column = ColumnMetadata.objects.get(id=column_id)
            column_name = column.column_name

            # Safety check: Only protect 'id' column
            if column_name == 'id':
                return Response(
                    {'error': 'Cannot delete ID column'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Get shared group info
            shared_group = table_meta.shared_table_group
            db_alias = shared_group.database_alias
            actual_db_table = shared_group.shared_db_table_name

            # Step 1: Drop column from physical database
            with connections[db_alias].cursor() as cursor:
                # SQLite doesn't support DROP COLUMN directly in older versions
                # But newer SQLite (3.35.0+) supports it
                try:
                    drop_sql = f"ALTER TABLE {actual_db_table} DROP COLUMN {column_name}"
                    cursor.execute(drop_sql)
                except Exception as db_error:
                    # If direct DROP fails, return error
                    # (SQLite might need table recreation for old versions)
                    return Response(
                        {'error': f'Database error: {str(db_error)}. Your SQLite version might not support DROP COLUMN.'},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR
                    )

            # Step 2: Delete all ColumnOverrides for this column
            ColumnOverride.objects.filter(column=column).delete()

            # Step 3: Delete ColumnMetadata
            column.delete()

            return Response({
                'status': 'success',
                'message': f'Column {column_name} deleted successfully'
            })

        except ColumnMetadata.DoesNotExist:
            return Response(
                {'error': 'Column not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def data(self, request, table_name=None):
        """
        Get actual data from the table based on metadata.
        GET /api/metadata/tables/{table_name}/data/?page=1&page_size=25&filters={...}

        Query Parameters:
        - page: Page number (default: 1)
        - page_size: Items per page (default: from metadata)
        - filters: JSON object with column filters
        - sort: Column name to sort by
        - sort_order: 'asc' or 'desc'
        """
        # Close all database connections to ensure fresh data
        from django.db import connections
        connections.close_all()

        print(f"\n🔎 DATA FETCH STARTED for table: {table_name}\n")
        try:
            table_meta = TableMetadata.objects.get(table_name=table_name)

            # Determine actual DB table name and database alias
            # For child tables, use parent's physical table
            if table_meta.is_child and table_meta.parent_table:
                actual_db_table = table_meta.parent_table.table_name
                db_alias = table_meta.parent_table.database_alias
            else:
                actual_db_table = table_meta.table_name
                db_alias = table_meta.database_alias

            # Ensure correct database is loaded
            if db_alias != 'default':
                if not ensure_database_loaded(db_alias):
                    return Response(
                        {'error': f'Database {db_alias} not available'},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR
                    )
                set_db_for_request(db_alias)

            # Get query parameters
            page = int(request.query_params.get('page', 1))
            page_size = int(request.query_params.get('page_size', table_meta.default_page_size))

            # Use table metadata defaults for sorting if not provided
            default_sort_col = table_meta.default_sort_column if table_meta.default_sort_column else 'id'
            default_sort_ord = table_meta.default_sort_order if table_meta.default_sort_order else 'desc'

            sort = request.query_params.get('sort', default_sort_col)
            sort_order = request.query_params.get('sort_order', default_sort_ord)

            # Parse filters from query parameters
            import json
            filters = {}
            filters_param = request.query_params.get('filters', '{}')
            try:
                filters = json.loads(filters_param) if isinstance(filters_param, str) else filters_param
            except json.JSONDecodeError:
                pass

            # Build SQL query - Apply column overrides for shared tables
            from .models import ColumnOverride

            # Get base visible columns
            # For child tables, use parent table's columns
            if table_meta.is_child and table_meta.parent_table:
                base_columns = table_meta.parent_table.columns.filter(is_visible_in_table=True).order_by('order')
            else:
                base_columns = table_meta.columns.filter(is_visible_in_table=True).order_by('order')

            # Apply column overrides if this is a child table
            visible_columns = []
            column_override_map = {}

            if table_meta.is_child and table_meta.parent_table:
                # Get column overrides for this specific table
                overrides = ColumnOverride.objects.filter(table=table_meta).select_related('column')
                column_override_map = {override.column_id: override for override in overrides}

            for col in base_columns:
                override = column_override_map.get(col.id)
                # If there's an override, check if column should be visible
                if override and override.is_visible_in_table is not None:
                    if override.is_visible_in_table:
                        visible_columns.append(col)
                else:
                    # No override or override is None, use default
                    visible_columns.append(col)

            column_names = [col.column_name for col in visible_columns]

            if not column_names:
                return Response(
                    {'error': 'No visible columns configured'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Debug: Check if timestamp columns are included
            print(f"🔍 DATA RETRIEVAL DEBUG for table '{table_name}':")
            print(f"   Visible columns: {column_names}")
            print(f"   Has kayit_zamani: {'kayit_zamani' in column_names}")
            print(f"   Has created_at: {'created_at' in column_names}")

            # Build SELECT query with proper casting for string columns
            # CRITICAL FIX: CAST TIMESTAMP columns as TEXT to prevent Django from parsing them as datetime
            select_parts = []
            for col in visible_columns:
                if col.data_type in ['string', 'datetime']:
                    # ALWAYS cast string and datetime as TEXT
                    # This prevents Django from trying to parse Turkish format timestamps
                    # Works for ANY date format, ANY table, ANY new table you create!
                    select_parts.append(f"CAST({col.column_name} AS TEXT) as {col.column_name}")
                    print(f"   ✓ Casting {col.column_name} as TEXT (data_type={col.data_type})")
                else:
                    select_parts.append(col.column_name)
            select_clause = ', '.join(select_parts)
            order_clause = f"ORDER BY {sort} {sort_order.upper()}"

            # Build WHERE clause for filters
            where_conditions = []
            filter_params = []

            # Get all column names and types from the actual database table for validation
            db_column_info = {}  # column_name -> data_type
            try:
                with connections[db_alias].cursor() as check_cursor:
                    check_cursor.execute(f"""
                        SELECT column_name, data_type 
                        FROM information_schema.columns 
                        WHERE table_name = %s
                    """, [actual_db_table])
                    for row in check_cursor.fetchall():
                        db_column_info[row[0]] = row[1]
            except Exception as e:
                print(f"   ⚠️ Could not fetch column info from DB: {e}")
                # fallback to metadata columns with unknown type
                for col_name in column_names:
                    db_column_info[col_name] = 'unknown'

            # Add user-provided filters (only for columns that exist in the table)
            if filters:
                for col_name, filter_value in filters.items():
                    if filter_value and str(filter_value).strip():
                        # Check for special filter suffixes
                        actual_col_name = col_name
                        filter_type = 'like'  # default filter type

                        # Handle __date suffix for date comparison (DATE(column) = value)
                        if col_name.endswith('__date'):
                            actual_col_name = col_name[:-6]  # Remove __date suffix
                            filter_type = 'date_eq'
                            print(f"   📅 Date filter detected: {actual_col_name} = {filter_value}")

                        # Skip filter columns that don't exist in the table
                        if actual_col_name not in db_column_info:
                            print(f"   ⚠️ Skipping filter for non-existent column: {actual_col_name}")
                            continue

                        col_type = db_column_info[actual_col_name]

                        if filter_type == 'date_eq':
                            # Date equality filter: DATE(column) = 'YYYY-MM-DD'
                            where_conditions.append(f"DATE({actual_col_name}) = %s")
                            filter_params.append(filter_value)
                        elif col_type in ('integer', 'bigint', 'smallint', 'numeric', 'decimal', 'real', 'double precision'):
                            # For numeric types, use CAST to TEXT for LIKE operation
                            where_conditions.append(f"CAST({actual_col_name} AS TEXT) LIKE %s")
                            filter_params.append(f"%{filter_value}%")
                        else:
                            where_conditions.append(f"{actual_col_name} LIKE %s")
                            filter_params.append(f"%{filter_value}%")

            # Add status filter conditions from table_config (for shared tables)
            if table_meta.shared_table_group and table_meta.table_config:
                # Parse table_config if it's a string (SQLite stores JSON as TEXT)
                config = table_meta.table_config
                if isinstance(config, str):
                    try:
                        config = json.loads(config)
                    except json.JSONDecodeError:
                        config = {}

                # Get status filter conditions from table_config
                status_filter_conditions = config.get('status_filter_conditions') if isinstance(config, dict) else None

                if status_filter_conditions:
                    for condition in status_filter_conditions:
                        col = condition.get('column')
                        op = condition.get('operator', '==')
                        val = condition.get('value')

                        if col and val:
                            if op == '==':
                                where_conditions.append(f"{col} = %s")
                                filter_params.append(val)
                            elif op == '!=':
                                where_conditions.append(f"{col} != %s")
                                filter_params.append(val)
                            elif op == 'contains':
                                where_conditions.append(f"{col} LIKE %s")
                                filter_params.append(f"%{val}%")

            # Apply display_days_limit filter (record age filter)
            # This filters records based on their creation date
            # 0 = today only, N = last N days, null/empty = all records
            if table_meta.display_days_limit is not None:
                # Find the date column to filter on (kayit_zamani, created_at, or similar)
                date_column = None
                for col_name in ['kayit_zamani', 'created_at', 'tarih', 'date']:
                    if col_name in db_column_info:
                        date_column = col_name
                        break

                if date_column:
                    # Detect database type for proper date arithmetic
                    is_postgresql = 'postgresql' in connections[db_alias].vendor.lower()

                    if table_meta.display_days_limit == 0:
                        # 0 = Show only TODAY's records
                        where_conditions.append(f"DATE({date_column}) = CURRENT_DATE")
                        print(f"   📅 Display filter: TODAY only (DATE({date_column}) = CURRENT_DATE)")
                    elif table_meta.display_days_limit > 0:
                        # N = Show last N days
                        if is_postgresql:
                            where_conditions.append(f"DATE({date_column}) >= CURRENT_DATE - INTERVAL '{table_meta.display_days_limit} days'")
                        else:
                            # SQLite syntax
                            where_conditions.append(f"DATE({date_column}) >= DATE('now', '-{table_meta.display_days_limit} days')")
                        print(f"   📅 Display filter: Last {table_meta.display_days_limit} days")
                else:
                    print(f"   ⚠️ No date column found for display_days_limit filter")

            where_clause = ""
            if where_conditions:
                where_clause = "WHERE " + " AND ".join(where_conditions)

            # Calculate offset
            offset = (page - 1) * page_size

            # Execute query - use actual_db_table instead of table_name
            with connections[db_alias].cursor() as cursor:
                # Get total count with filters
                count_query = f"SELECT COUNT(*) FROM {actual_db_table} {where_clause}"
                cursor.execute(count_query, filter_params)
                total_count = cursor.fetchone()[0]

                # Get data with filters
                query = f"""
                    SELECT {select_clause}
                    FROM {actual_db_table}
                    {where_clause}
                    {order_clause}
                    LIMIT {page_size} OFFSET {offset}
                """
                print(f"   Query: {query}")
                cursor.execute(query, filter_params)
                rows = cursor.fetchall()
                print(f"   Fetched {len(rows)} rows")
                if rows and len(rows) > 0:
                    print(f"   Full row data: {rows[0]}")
                    print(f"   Row has {len(rows[0])} columns, expected {len(visible_columns)} columns")

            # Format data
            data = []
            for row in rows:
                row_dict = {}
                for idx, col in enumerate(visible_columns):
                    row_dict[col.column_name] = row[idx]
                data.append(row_dict)

            # Debug: Check if timestamp columns made it to the final data
            if data and len(data) > 0:
                with open('/tmp/data_debug.log', 'w') as f:
                    f.write(f"Visible columns: {[c.column_name for c in visible_columns]}\n")
                    f.write(f"First row from DB: {rows[0] if rows else 'NO ROWS'}\n")
                    f.write(f"First row dict: {data[0]}\n")
                    f.write(f"kayit_zamani value: {data[0].get('kayit_zamani')}\n")
                    f.write(f"created_at value: {data[0].get('created_at')}\n")

            # Calculate pagination info
            total_pages = (total_count + page_size - 1) // page_size

            # Build schema response - for child tables, include parent columns
            schema_data = TableMetadataSerializer(table_meta).data

            if table_meta.is_child and table_meta.parent_table:
                # Apply same child table logic as retrieve/schema endpoints
                parent_table = table_meta.parent_table
                base_columns = parent_table.columns.all().order_by('order')

                enhanced_columns = []
                for col in base_columns:
                    col_data = {
                        'id': col.id,
                        'column_name': col.column_name,
                        'display_name': col.display_name,
                        'data_type': col.data_type,
                        'input_type': col.input_type,
                        'is_visible_in_table': col.is_visible_in_table,
                        'is_visible_in_form': col.is_visible_in_form,
                        'is_required': col.is_required,
                        'is_sortable': col.is_sortable,
                        'is_filterable': col.is_filterable,
                        'is_editable': True,
                        'max_length': col.max_length,
                        'order': col.order,
                        'data_source': col.data_source,
                        'is_dropdown': col.is_dropdown,
                        'dropdown_options': col.dropdown_options,
                        'is_status_column': col.is_status_column,
                        'status_options': col.status_options,
                    }

                    # Check for column overrides
                    override = ColumnOverride.objects.filter(
                        table=table_meta,
                        column=col
                    ).first()

                    if override:
                        if override.is_visible_in_table is not None:
                            col_data['is_visible_in_table'] = override.is_visible_in_table
                        if override.is_visible_in_form is not None:
                            col_data['is_visible_in_form'] = override.is_visible_in_form
                        if override.is_editable is not None:
                            col_data['is_editable'] = override.is_editable
                        if override.display_name_override:
                            col_data['display_name'] = override.display_name_override

                    enhanced_columns.append(col_data)

                schema_data['columns'] = enhanced_columns
                schema_data['is_child'] = True
                schema_data['parent_table_name'] = parent_table.table_name
                schema_data['actual_db_table'] = parent_table.table_name

            # Trigger table matching on page refresh (async)
            try:
                from .models import TableMatchingConfig
                from .table_matching_engine import TableMatchingEngine
                
                # Find configs that target this table and have trigger_on_page_refresh enabled
                matching_configs = TableMatchingConfig.objects.filter(
                    target_table=table_meta,
                    is_active=True,
                    trigger_on_page_refresh=True
                )
                
                for config in matching_configs:
                    try:
                        engine = TableMatchingEngine(config)
                        # Match pending records (NULL source_table_id) - limit to 10 for quick response
                        result = engine.match_pending_records(limit=10)
                        print(f"🔄 Page refresh triggered matching for config '{config.name}': {result}")
                    except Exception as me:
                        print(f"⚠️ Matching error for config '{config.name}': {me}")
            except Exception as te:
                print(f"⚠️ Table matching trigger error: {te}")

            return Response({
                'schema': schema_data,
                'data': data,
                'pagination': {
                    'page': page,
                    'page_size': page_size,
                    'total_count': total_count,
                    'total_pages': total_pages,
                    'has_next': page < total_pages,
                    'has_previous': page > 1
                }
            })

        except TableMetadata.DoesNotExist:
            return Response(
                {'error': f'Table {table_name} not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def row(self, request, table_name=None):
        """
        Get a single row by ID.
        GET /api/metadata/tables/{table_name}/row/?id=123
        """
        try:
            table_meta = TableMetadata.objects.get(table_name=table_name)
            row_id = request.query_params.get('id')

            if not row_id:
                return Response(
                    {'error': 'Row ID is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Determine actual DB table and database alias (support shared tables)
            if table_meta.shared_table_group:
                actual_db_table = table_meta.shared_table_group.shared_db_table_name
                db_alias = table_meta.shared_table_group.database_alias
            else:
                actual_db_table = table_meta.table_name
                db_alias = table_meta.database_alias

            # Ensure correct database
            if db_alias != 'default':
                ensure_database_loaded(db_alias)
                set_db_for_request(db_alias)

            # Get all columns for form
            all_columns = table_meta.columns.all().order_by('order')
            column_names = [col.column_name for col in all_columns]

            # Build SELECT query with CAST for string and datetime columns to prevent datetime parsing issues
            select_parts = []
            for col in all_columns:
                if col.data_type in ['string', 'datetime']:
                    # ALWAYS cast string and datetime as TEXT - works for any format!
                    select_parts.append(f"CAST({col.column_name} AS TEXT) as {col.column_name}")
                else:
                    select_parts.append(col.column_name)
            select_clause = ', '.join(select_parts)

            with connections[db_alias].cursor() as cursor:
                query = f"SELECT {select_clause} FROM {actual_db_table} WHERE id = %s"
                cursor.execute(query, [row_id])
                row = cursor.fetchone()

                if not row:
                    return Response(
                        {'error': 'Row not found'},
                        status=status.HTTP_404_NOT_FOUND
                    )

            # Format data
            row_dict = {}
            for idx, col in enumerate(all_columns):
                row_dict[col.column_name] = row[idx]

            # Execute dialog integrations if this is for a row detail dialog
            # Find row detail dialog for this table
            row_detail_dialog = DialogMetadata.objects.filter(
                table=table_meta,
                is_row_detail_dialog=True,
                is_active=True
            ).first()

            if row_detail_dialog:
                # Find all on_load integrations for this dialog
                on_load_integrations = Integration.objects.filter(
                    target_type='dialog',
                    target_dialog=row_detail_dialog,
                    trigger='on_load',
                    is_active=True
                )

                # Execute each integration
                service = IntegrationService(table_name, table_meta.database_alias)
                for integration in on_load_integrations:
                    try:
                        value = service.execute_integration(
                            integration=integration,
                            row_id=int(row_id),
                            row_data=row_dict
                        )

                        # Update row_dict with integration result
                        if value is not None:
                            row_dict[integration.column_field_name] = value
                            print(f"✅ Dialog Integration '{integration.name}' executed: {integration.column_field_name} = {value}")

                    except Exception as e:
                        print(f"❌ Dialog Integration '{integration.name}' failed: {str(e)}")
                        # Don't fail the whole request, just skip this integration

            return Response({
                'schema': TableMetadataSerializer(table_meta).data,
                'data': row_dict
            })

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def integration_config(self, request, table_name=None):
        """
        Get integration configuration for a table.
        Returns column configurations grouped by data source type.
        GET /api/metadata/tables/{table_name}/integration_config/
        """
        try:
            service = IntegrationService(table_name)
            config = service.get_column_config()
            return Response(config)
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _evaluate_calculation_columns(self, table_meta, merged_data, row_id=None, db_alias=None):
        """
        Evaluate calculation columns and add results to merged_data.
        Formula format: [{'column': 'col1', 'operator': '+'}, {'column': 'col2'}]
        Supports both direct tables and child tables (looks up parent table columns).

        For UPDATE operations (row_id provided), fetches existing row data first
        to ensure all source columns are available for calculation.
        """
        # File-based logging for debugging
        import datetime
        def log(msg):
            with open('/tmp/calculation_debug.log', 'a') as f:
                f.write(f"[{datetime.datetime.now()}] {msg}\n")
            print(msg)

        log(f"🔢 CALCULATION START: table={table_meta.table_name}, row_id={row_id}")

        # For child tables, columns are defined on the parent table
        # So we need to check both the current table and its parent
        tables_to_check = [table_meta]
        if table_meta.is_child and table_meta.parent_table:
            tables_to_check.append(table_meta.parent_table)
            log(f"🔢 CALCULATION: Added parent table {table_meta.parent_table.table_name}")

        log(f"🔢 CALCULATION: Table={table_meta.table_name}, is_child={table_meta.is_child}")
        log(f"🔢 CALCULATION: Checking tables: {[t.table_name for t in tables_to_check]}")
        log(f"🔢 CALCULATION: Merged data: {merged_data}")
        log(f"🔢 CALCULATION: row_id={row_id}, db_alias={db_alias}")

        calc_columns = ColumnMetadata.objects.filter(
            table__in=tables_to_check,
            is_calculation_column=True,
            calculation_formula__isnull=False
        )

        log(f"🔢 CALCULATION: Found {calc_columns.count()} calculation columns")

        if calc_columns.count() == 0:
            log("🔢 CALCULATION: No calculation columns found, returning")
            return merged_data

        # Determine actual DB table name for fetching existing data
        if table_meta.shared_table_group:
            actual_db_table = table_meta.shared_table_group.shared_db_table_name
            actual_db_alias = table_meta.shared_table_group.database_alias
        elif table_meta.is_child and table_meta.parent_table:
            actual_db_table = table_meta.parent_table.table_name
            actual_db_alias = table_meta.parent_table.database_alias
        else:
            actual_db_table = table_meta.table_name
            actual_db_alias = table_meta.database_alias

        # Use provided db_alias if available
        if db_alias:
            actual_db_alias = db_alias

        log(f"🔢 CALCULATION: actual_db_table={actual_db_table}, actual_db_alias={actual_db_alias}")

        # For UPDATE operations, fetch existing row data to get source column values
        existing_data = {}
        if row_id:
            try:
                # Collect all source columns needed for calculation
                source_columns_set = set()
                for calc_col in calc_columns:
                    formula = calc_col.calculation_formula
                    if formula:
                        for item in formula:
                            col_name = item.get('column')
                            if col_name:
                                source_columns_set.add(col_name)

                # Convert to list to maintain consistent order for SQL query and result mapping
                source_columns = list(source_columns_set)
                log(f"🔢 CALCULATION: Source columns needed: {source_columns}")

                if source_columns:
                    columns_str = ', '.join(source_columns)
                    query = f"SELECT {columns_str} FROM {actual_db_table} WHERE id = %s"
                    log(f"🔢 CALCULATION: Fetching existing data: {query}")

                    with connections[actual_db_alias].cursor() as cursor:
                        cursor.execute(query, [row_id])
                        row = cursor.fetchone()
                        if row:
                            for i, col_name in enumerate(source_columns):
                                existing_data[col_name] = row[i]
                            log(f"🔢 CALCULATION: Existing data from DB: {existing_data}")
                        else:
                            log(f"🔢 CALCULATION: No existing row found for id={row_id}")
            except Exception as e:
                log(f"🔢 CALCULATION: Error fetching existing data: {e}")
                import traceback
                traceback.print_exc()

        # Merge existing data with new merged_data (new values override existing)
        calculation_data = {**existing_data, **merged_data}
        log(f"🔢 CALCULATION: Combined data for calculation: {calculation_data}")

        for calc_col in calc_columns:
            formula = calc_col.calculation_formula
            log(f"🔢 CALCULATION: Processing column '{calc_col.column_name}' with formula: {formula}")

            if not formula or len(formula) == 0:
                log(f"🔢 CALCULATION: Skipping - empty formula")
                continue

            result = None
            current_op = None
            has_null = False

            for item in formula:
                col_name = item.get('column')
                val = calculation_data.get(col_name)
                log(f"🔢 CALCULATION: Column '{col_name}' = {val} (type: {type(val).__name__})")

                # If any source value is None or empty, result is None
                if val is None or val == '':
                    log(f"🔢 CALCULATION: NULL value found for '{col_name}'")
                    has_null = True
                    break

                try:
                    val = float(val)
                except (ValueError, TypeError) as e:
                    log(f"🔢 CALCULATION: Cannot convert '{val}' to float: {e}")
                    has_null = True
                    break

                if result is None:
                    result = val
                    log(f"🔢 CALCULATION: Initial result = {result}")
                else:
                    log(f"🔢 CALCULATION: Applying {current_op} {val}")
                    if current_op == '+':
                        result += val
                    elif current_op == '-':
                        result -= val
                    elif current_op == '*':
                        result *= val
                    elif current_op == '/':
                        if val != 0:
                            result /= val
                        else:
                            has_null = True
                            break
                    log(f"🔢 CALCULATION: Result after operation = {result}")

                current_op = item.get('operator')

            # Store result (None if any source was null)
            if has_null:
                merged_data[calc_col.column_name] = None
                log(f"🔢 CALCULATION: Final result for '{calc_col.column_name}' = None (has_null)")
            else:
                # Round to 2 decimal places for cleaner numbers
                merged_data[calc_col.column_name] = round(result, 2) if result is not None else None
                log(f"🔢 CALCULATION: Final result for '{calc_col.column_name}' = {merged_data[calc_col.column_name]}")

        log(f"🔢 CALCULATION END: merged_data={merged_data}")
        return merged_data

    @action(detail=True, methods=['post'])
    def create_record(self, request, table_name=None):
        """
        Create a new record with integration support.
        Pre-fills auto_func and external_readonly fields before saving.
        POST /api/metadata/tables/{table_name}/create_record/
        Body: {column_name: value, ...}
        """
        try:
            table_meta = TableMetadata.objects.get(table_name=table_name)

            # Determine actual DB table and database alias
            # Priority: shared_table_group > parent_table (child) > self
            if table_meta.shared_table_group:
                actual_db_table = table_meta.shared_table_group.shared_db_table_name
                db_alias = table_meta.shared_table_group.database_alias
            elif table_meta.is_child and table_meta.parent_table:
                actual_db_table = table_meta.parent_table.table_name
                db_alias = table_meta.parent_table.database_alias
            else:
                actual_db_table = table_meta.table_name
                db_alias = table_meta.database_alias

            # Ensure correct database
            if db_alias != 'default':
                ensure_database_loaded(db_alias)
                set_db_for_request(db_alias)

            # Get user input data
            user_data = request.data

            # Use IntegrationService to merge data
            service = IntegrationService(actual_db_table, db_alias)
            merged_data = service.merge_data(user_data, row_id=None)

            # Evaluate calculation columns (no row_id for INSERT)
            merged_data = self._evaluate_calculation_columns(table_meta, merged_data, row_id=None, db_alias=db_alias)

            # Build INSERT query
            columns = list(merged_data.keys())
            values = [merged_data[col] for col in columns]
            placeholders = ', '.join(['%s'] * len(columns))
            columns_clause = ', '.join(columns)

            query = f"INSERT INTO {actual_db_table} ({columns_clause}) VALUES ({placeholders})"

            with connections[db_alias].cursor() as cursor:
                cursor.execute(query, values)
                # Get the inserted ID
                cursor.execute("SELECT last_insert_rowid()")
                new_id = cursor.fetchone()[0]

            # Commit and close the connection to ensure data is visible
            connections[db_alias].commit()
            connections[db_alias].close()

            return Response({
                'status': 'success',
                'message': 'Record created successfully',
                'id': new_id,
                'row_id': new_id,  # For consistency
                'data': merged_data
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def update_record(self, request, table_name=None):
        """
        Update an existing record with integration support.
        POST /api/metadata/tables/{table_name}/update_record/
        Body: {id: 123, column_name: value, ...}
        """
        # File-based debug logging
        import datetime
        def log_update(msg):
            with open('/tmp/calculation_debug.log', 'a') as f:
                f.write(f"[{datetime.datetime.now()}] UPDATE_RECORD: {msg}\n")
            print(msg)

        log_update(f"========== UPDATE_RECORD CALLED ==========")
        log_update(f"Table: {table_name}, Data: {request.data}")

        try:
            table_meta = TableMetadata.objects.get(table_name=table_name)
            row_id = request.data.get('id')

            if not row_id:
                return Response(
                    {'error': 'ID is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Determine actual DB table and database alias
            # Priority: shared_table_group > parent_table (child) > self
            if table_meta.shared_table_group:
                actual_db_table = table_meta.shared_table_group.shared_db_table_name
                db_alias = table_meta.shared_table_group.database_alias
            elif table_meta.is_child and table_meta.parent_table:
                actual_db_table = table_meta.parent_table.table_name
                db_alias = table_meta.parent_table.database_alias
            else:
                actual_db_table = table_meta.table_name
                db_alias = table_meta.database_alias

            # Ensure correct database
            if db_alias != 'default':
                ensure_database_loaded(db_alias)
                set_db_for_request(db_alias)

            # Get user input data (excluding id)
            user_data = {k: v for k, v in request.data.items() if k != 'id'}

            # Use IntegrationService to merge data
            service = IntegrationService(actual_db_table, db_alias)
            merged_data = service.merge_data(user_data, row_id=row_id)

            # Evaluate calculation columns (pass row_id to fetch existing data)
            merged_data = self._evaluate_calculation_columns(table_meta, merged_data, row_id=row_id, db_alias=db_alias)

            # Build UPDATE query
            set_clause = ', '.join([f"{col} = %s" for col in merged_data.keys()])
            values = list(merged_data.values()) + [row_id]

            query = f"UPDATE {actual_db_table} SET {set_clause} WHERE id = %s"

            with connections[db_alias].cursor() as cursor:
                cursor.execute(query, values)

            # Commit and close the connection to ensure data is visible
            connections[db_alias].commit()
            connections[db_alias].close()

            return Response({
                'status': 'success',
                'message': 'Record updated successfully',
                'id': row_id,
                'data': merged_data
            })

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def dynamic_select_options(self, request, table_name=None):
        """
        Get options for a dynamic select field.
        GET /api/metadata/tables/{table_name}/dynamic_select_options/?column=field_name&search=query
        """
        try:
            column_name = request.query_params.get('column')
            search_query = request.query_params.get('search', '')

            if not column_name:
                return Response(
                    {'error': 'Column name is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            service = IntegrationService(table_name)
            options = service.get_dynamic_select_options(column_name, search_query)

            return Response({
                'column': column_name,
                'options': options
            })

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def export_pdf(self, request, table_name=None):
        """
        Export table to PDF
        POST /api/metadata/tables/{table_name}/export_pdf/
        """
        from .export import export_table_to_pdf
        import logging
        logger = logging.getLogger(__name__)

        try:
            filters = request.data.get('filters', {})
            user = getattr(request, 'user', None)
            return export_table_to_pdf(table_name, filters, user)
        except Exception as e:
            logger.error(f'PDF export error for table {table_name}: {str(e)}', exc_info=True)
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def export_excel(self, request, table_name=None):
        """
        Export table to Excel
        POST /api/metadata/tables/{table_name}/export_excel/
        """
        from .export import export_table_to_excel
        import logging
        logger = logging.getLogger(__name__)

        try:
            filters = request.data.get('filters', {})
            user = getattr(request, 'user', None)
            return export_table_to_excel(table_name, filters, user)
        except Exception as e:
            logger.error(f'Excel export error for table {table_name}: {str(e)}', exc_info=True)
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'], url_path='button/(?P<button_name>[^/.]+)')
    def execute_button(self, request, table_name=None, button_name=None):
        """
        Execute a button action with column mapping support
        POST /api/metadata/tables/{table_name}/button/{button_name}/

        Body:
        {
            "action": "row" | "genel",
            "row_id": number | null,
            "data": {...},
            "column_mappings": {
                "column_name": "value",
                ...
            }
        }
        """
        try:
            from django.db.models import Q

            table_meta = TableMetadata.objects.get(table_name=table_name)

            # Try to find button by table OR data_table (for dialog buttons where table=NULL)
            # Also check parent table for child tables
            button = None
            search_tables = [table_meta]
            if table_meta.is_child and table_meta.parent_table:
                search_tables.append(table_meta.parent_table)

            for search_table in search_tables:
                try:
                    button = ButtonMetadata.objects.get(table=search_table, button_name=button_name)
                    break
                except ButtonMetadata.DoesNotExist:
                    pass

                try:
                    button = ButtonMetadata.objects.get(data_table=search_table, button_name=button_name)
                    break
                except ButtonMetadata.DoesNotExist:
                    pass

            if not button:
                return Response(
                    {'success': False, 'error': f'Buton {button_name} bulunamadı'},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Determine actual DB table and database alias
            # Priority: 1) button.data_table (physical table for child tables)
            #           2) shared_table_group
            #           3) table itself
            if button.data_table:
                # Use the data_table if specified (for child tables, this is the parent table)
                target_table = button.data_table
                if target_table.shared_table_group:
                    actual_db_table = target_table.shared_table_group.shared_db_table_name
                    db_alias = target_table.shared_table_group.database_alias
                else:
                    actual_db_table = target_table.table_name
                    db_alias = target_table.database_alias
            elif table_meta.shared_table_group:
                actual_db_table = table_meta.shared_table_group.shared_db_table_name
                db_alias = table_meta.shared_table_group.database_alias
            else:
                actual_db_table = table_meta.table_name
                db_alias = table_meta.database_alias

            # Ensure correct database
            if db_alias != 'default':
                ensure_database_loaded(db_alias)
                set_db_for_request(db_alias)

            # Extract request data
            action_type = request.data.get('action', 'genel')
            row_id = request.data.get('row_id')
            form_data = request.data.get('data', {})
            column_mappings = request.data.get('column_mappings', {})

            # File-based debug logging
            import datetime
            def log_exec(msg):
                with open('/tmp/calculation_debug.log', 'a') as f:
                    f.write(f"[{datetime.datetime.now()}] EXEC_BUTTON: {msg}\n")
                print(msg)

            log_exec(f"========== BUTTON EXECUTE START ==========")
            log_exec(f"Table: {table_name}, Button: {button_name}")
            log_exec(f"Actual DB Table: {actual_db_table}")
            log_exec(f"Action: {action_type}, Row ID: {row_id}")
            log_exec(f"Form Data: {form_data}")
            log_exec(f"Column Mappings: {column_mappings}")
            log_exec(f"Database: {db_alias}")

            # Initialize column_mappings if not exists
            if not column_mappings:
                column_mappings = {}

            # Check for change_status action
            if 'change_status' in button.button_action_types and button.status_target_column and button.target_status:
                from datetime import datetime

                print(f"\n🔍 CHANGE STATUS ACTION:")
                print(f"   Status Column: {button.status_target_column}")
                print(f"   Target Status: {button.target_status}")

                # Add status to column_mappings
                column_mappings[button.status_target_column] = button.target_status
                print(f"   ✅ STATUS SET: {button.status_target_column} = {button.target_status}\n")

            # Check for button-triggered auto_timestamp columns (UPDATE operations)
            if row_id:  # This is an UPDATE operation on an existing record
                from datetime import datetime

                print(f"\n🔍 BUTTON-TRIGGERED TIMESTAMP CHECK:")
                print(f"   Button ID: {button.id}")
                print(f"   Button Name: {button_name}")

                # Find columns that should be updated when this button is pressed
                button_triggered_columns = ColumnMetadata.objects.filter(
                    table=table_meta,
                    data_source='auto_timestamp',
                    auto_timestamp_on_button=True,
                    auto_timestamp_button=button
                )

                print(f"   📋 Found {button_triggered_columns.count()} button-triggered timestamp columns")

                for col in button_triggered_columns:
                    format_str = col.timestamp_format or '%d/%m/%Y %H:%M:%S'
                    current_time = datetime.now().strftime(format_str)

                    column_mappings[col.column_name] = current_time
                    print(f"   ✅ BUTTON-TRIGGERED TIMESTAMP: {col.column_name} = {current_time}")

                print(f"   column_mappings after button trigger: {column_mappings}\n")

            # Check for auto_trigger_timestamp
            if button.auto_trigger_timestamp and button.auto_trigger_column:
                from datetime import datetime

                print(f"\n🔍 AUTO TRIGGER TIMESTAMP:")
                print(f"   Column: {button.auto_trigger_column}")

                # Get column metadata to determine proper format based on data type
                try:
                    # Use data_table if specified, otherwise use table
                    target_table_for_column = button.data_table if button.data_table else table_meta
                    target_column_meta = ColumnMetadata.objects.get(
                        table=target_table_for_column,
                        column_name=button.auto_trigger_column
                    )

                    # Determine format based on column data_type
                    if target_column_meta.data_type == 'date':
                        # SQLite date format: YYYY-MM-DD
                        format_str = '%Y-%m-%d'
                        print(f"   Column type: date → Format: YYYY-MM-DD")
                    elif target_column_meta.data_type == 'time':
                        # SQLite time format: HH:MM:SS
                        format_str = '%H:%M:%S'
                        print(f"   Column type: time → Format: HH:MM:SS")
                    else:  # datetime
                        # SQLite datetime format: YYYY-MM-DD HH:MM:SS
                        format_str = '%Y-%m-%d %H:%M:%S'
                        print(f"   Column type: datetime → Format: YYYY-MM-DD HH:MM:SS")

                    current_time = datetime.now().strftime(format_str)

                    # Add to column_mappings
                    column_mappings[button.auto_trigger_column] = current_time
                    print(f"   ✅ AUTO TRIGGER: {button.auto_trigger_column} = {current_time}\n")

                except ColumnMetadata.DoesNotExist:
                    print(f"   ❌ Column {button.auto_trigger_column} not found in table metadata")
                except Exception as e:
                    print(f"   ❌ Error in auto trigger: {str(e)}")

            # If column_mappings exist, update the database row
            if column_mappings and row_id:
                # Use IntegrationService to add auto_timestamp and auto_func columns
                from apps.metadata.services import IntegrationService
                import datetime

                def log_button_update(msg):
                    with open('/tmp/calculation_debug.log', 'a') as f:
                        f.write(f"[{datetime.datetime.now()}] BUTTON_UPDATE: {msg}\n")
                    print(msg)

                log_button_update(f"🔍 UPDATE PATH - column_mappings: {column_mappings}")
                log_button_update(f"🔍 UPDATE PATH - row_id: {row_id}, table_meta: {table_meta.table_name}")

                service = IntegrationService(table_name, db_alias)
                merged_data = service.merge_data(column_mappings, row_id=row_id)

                log_button_update(f"🔍 UPDATE PATH - After merge_data: {merged_data}")

                # Evaluate calculation columns (İşlem Kolonları) - pass row_id to fetch existing data
                log_button_update(f"🔍 UPDATE PATH - About to call _evaluate_calculation_columns")
                merged_data = self._evaluate_calculation_columns(table_meta, merged_data, row_id=row_id, db_alias=db_alias)

                log_button_update(f"🔍 UPDATE PATH - After calculation: {merged_data}")

                # Build UPDATE query for column mappings
                set_clause = ', '.join([f"{col} = %s" for col in merged_data.keys()])
                values = list(merged_data.values()) + [row_id]

                query = f"UPDATE {actual_db_table} SET {set_clause} WHERE id = %s"

                print(f"✅ Executing UPDATE Query:")
                print(f"   Query: {query}")
                print(f"   Values: {values}")

                with connections[db_alias].cursor() as cursor:
                    cursor.execute(query, values)
                    rows_affected = cursor.rowcount
                    print(f"   Rows Affected: {rows_affected}\n")

                # Commit and close the connection to ensure data is visible
                connections[db_alias].commit()
                connections[db_alias].close()

                # AFTER column mappings, check if there's also a custom function to execute
                # This enables multi-action support (e.g., save + change status)
                if button.function_name and 'default' in button.button_action_types:
                    print(f"🔧 MULTI-ACTION: Executing custom function after column mappings")
                    print(f"   Function: {button.function_name}")

                    # Try to call custom function
                    try:
                        import ozelbutonolustur
                        if hasattr(ozelbutonolustur, button.function_name):
                            func = getattr(ozelbutonolustur, button.function_name)
                            request_data = {
                                'user': request.user,
                                'params': form_data
                            }
                            result = func(row_id, request_data, db_alias)
                            print(f"   ✅ Custom function result: {result}")

                            # Return combined result
                            return Response({
                                'success': True,
                                'message': f'{rows_affected} satır güncellendi. {result.get("message", "")}',
                                'custom_result': result
                            })
                        else:
                            print(f"   ⚠️ Custom function '{button.function_name}' not found in ozelbutonolustur.py")
                    except Exception as e:
                        print(f"   ❌ Error calling custom function: {str(e)}")
                        import traceback
                        traceback.print_exc()

                return Response({
                    'success': True,
                    'message': f'İşlem başarılı - {rows_affected} satır güncellendi'
                })
            elif column_mappings and not row_id:
                # Create new row with column mappings
                # Use IntegrationService to add auto_timestamp and auto_func columns
                from apps.metadata.services import IntegrationService
                import datetime

                def log_button(msg):
                    with open('/tmp/calculation_debug.log', 'a') as f:
                        f.write(f"[{datetime.datetime.now()}] BUTTON: {msg}\n")
                    print(msg)

                log_button(f"🔍 INSERT PATH - Frontend columnMappings received: {column_mappings}")
                log_button(f"🔍 INSERT PATH - table_meta: {table_meta.table_name}, is_child: {table_meta.is_child}")

                service = IntegrationService(table_name, db_alias)
                merged_data = service.merge_data(column_mappings, row_id=None)

                log_button(f"🔍 INSERT PATH - After merge_data: {merged_data}")

                # Evaluate calculation columns (İşlem Kolonları) - no row_id for INSERT
                log_button(f"🔍 INSERT PATH - About to call _evaluate_calculation_columns")
                merged_data = self._evaluate_calculation_columns(table_meta, merged_data, row_id=None, db_alias=db_alias)

                log_button(f"🔍 INSERT PATH - After calculation: {merged_data}")

                columns = ', '.join(merged_data.keys())
                placeholders = ', '.join(['%s'] * len(merged_data))
                values = list(merged_data.values())

                # Use RETURNING id for PostgreSQL compatibility
                query = f"INSERT INTO {actual_db_table} ({columns}) VALUES ({placeholders}) RETURNING id"

                print(f"✅ Executing INSERT Query:")
                print(f"   Query: {query}")
                print(f"   Values: {values}")

                with connections[db_alias].cursor() as cursor:
                    cursor.execute(query, values)
                    # Fetch the returned ID for PostgreSQL
                    result = cursor.fetchone()
                    new_id = result[0] if result else None
                    print(f"   New Row ID: {new_id}\n")

                # Commit and close the connection to ensure data is visible
                connections[db_alias].commit()
                connections[db_alias].close()

                # AFTER creating record, check if there's also a custom function to execute
                # This enables multi-action support (e.g., save + change status)
                if button.function_name and 'default' in button.button_action_types:
                    print(f"🔧 MULTI-ACTION: Executing custom function after INSERT")
                    print(f"   Function: {button.function_name}")
                    print(f"   New Row ID: {new_id}")

                    # Try to call custom function
                    try:
                        import ozelbutonolustur
                        if hasattr(ozelbutonolustur, button.function_name):
                            func = getattr(ozelbutonolustur, button.function_name)
                            request_data = {
                                'user': request.user,
                                'params': form_data
                            }
                            result = func(new_id, request_data, db_alias)
                            print(f"   ✅ Custom function result: {result}")

                            # Return combined result
                            return Response({
                                'success': True,
                                'message': f'Yeni kayıt oluşturuldu. {result.get("message", "")}',
                                'id': new_id,
                                'row_id': new_id,
                                'custom_result': result
                            })
                        else:
                            print(f"   ⚠️ Custom function '{button.function_name}' not found in ozelbutonolustur.py")
                    except Exception as e:
                        print(f"   ❌ Error calling custom function: {str(e)}")
                        import traceback
                        traceback.print_exc()

                return Response({
                    'success': True,
                    'message': 'Yeni kayıt oluşturuldu',
                    'id': new_id,
                    'row_id': new_id  # For dialog button secondary actions
                })
            else:
                # No column mappings - execute button function if exists
                if button.function_name and button.function_name != 'open_dialog':
                    # Call custom function (future implementation)
                    pass

                return Response({
                    'success': True,
                    'message': 'İşlem başarılı'
                })

        except TableMetadata.DoesNotExist:
            return Response({
                'success': False,
                'error': f'Tablo {table_name} bulunamadı'
            }, status=status.HTTP_404_NOT_FOUND)
        except ButtonMetadata.DoesNotExist:
            return Response({
                'success': False,
                'error': f'Buton {button_name} bulunamadı'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'error': f'Hata oluştu: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['get'], url_path='row-detail-dialog')
    def row_detail_dialog(self, request, table_name=None):
        """
        Get the row detail dialog configuration for this table.
        GET /api/metadata/tables/{table_name}/row-detail-dialog/
        """
        try:
            table_meta = self.get_object()

            # Find the row detail dialog for this table
            row_dialog = DialogMetadata.objects.filter(
                table=table_meta,
                is_row_detail_dialog=True,
                is_active=True
            ).first()

            if not row_dialog:
                # Return a default configuration if no dialog is configured
                return Response({
                    'exists': False,
                    'message': 'No row detail dialog configured for this table'
                })

            serializer = DialogMetadataSerializer(row_dialog)
            return Response({
                'exists': True,
                'dialog': serializer.data
            })

        except TableMetadata.DoesNotExist:
            return Response(
                {'error': f'Table {table_name} not found'},
                status=status.HTTP_404_NOT_FOUND
            )


class ColumnMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing column metadata.
    """
    queryset = ColumnMetadata.objects.all()
    serializer_class = ColumnMetadataSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by integration_id
        integration_id = self.request.query_params.get('integration_id')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by table
        table_id = self.request.query_params.get('table')
        if table_id:
            queryset = queryset.filter(table_id=table_id)

        return queryset


class ButtonMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing button metadata.
    """
    queryset = ButtonMetadata.objects.all()
    serializer_class = ButtonMetadataSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by integration_id
        integration_id = self.request.query_params.get('integration_id')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by table
        table_id = self.request.query_params.get('table')
        if table_id:
            queryset = queryset.filter(table_id=table_id)

        return queryset


class DialogMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing dialog metadata.
    Supports creating new database columns from dialog fields.
    """
    queryset = DialogMetadata.objects.all()
    serializer_class = DialogMetadataSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by integration_id
        integration_id = self.request.query_params.get('integration_id')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by table
        table_id = self.request.query_params.get('table')
        if table_id:
            queryset = queryset.filter(table_id=table_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset

    def destroy(self, request, *args, **kwargs):
        """
        Override destroy to also delete buttons that reference this dialog via dialog_id (CharField).
        Buttons with related_dialog (ForeignKey) will be deleted automatically via CASCADE.
        """
        from apps.metadata.models import ButtonMetadata

        instance = self.get_object()

        # Find and delete buttons that reference this dialog via dialog_id (CharField)
        # This covers buttons that open this dialog (opens_dialog=True)
        buttons_with_dialog_id = ButtonMetadata.objects.filter(dialog_id=instance.dialog_name)
        buttons_count = buttons_with_dialog_id.count()

        if buttons_count > 0:
            print(f"🗑️ Deleting {buttons_count} button(s) that reference dialog '{instance.dialog_name}' via dialog_id")
            buttons_with_dialog_id.delete()

        # Now delete the dialog itself (this will CASCADE delete buttons with related_dialog FK)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get', 'post'], url_path='dialog-table-data')
    def dialog_table_data(self, request):
        """
        Get or save data from/to dialog's own table
        GET /api/metadata/dialogs/dialog-table-data/?table_name=test_data&filter_value=123&filter_column=plaka
        POST /api/metadata/dialogs/dialog-table-data/ with body: {table_name, parent_id, data}
        """
        if request.method == 'POST':
            return self._save_dialog_table_data(request)

        # GET method
        table_name = request.query_params.get('table_name')
        filter_value = request.query_params.get('filter_value') or request.query_params.get('parent_id')
        filter_column = request.query_params.get('filter_column', 'parent_id')

        if not table_name:
            return Response(
                {'error': 'table_name parameter is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Query the dialog table
            with connections['default'].cursor() as cursor:
                if filter_value:
                    # Use %s for PostgreSQL, filter by specified column
                    cursor.execute(
                        f"SELECT * FROM {table_name} WHERE {filter_column} = %s ORDER BY id DESC",
                        [filter_value]
                    )
                else:
                    cursor.execute(f"SELECT * FROM {table_name} ORDER BY id DESC")

                columns = [col[0] for col in cursor.description]
                rows = cursor.fetchall()

                data = []
                for row in rows:
                    row_dict = {}
                    for idx, col in enumerate(columns):
                        row_dict[col] = row[idx]
                    data.append(row_dict)

            return Response({
                'data': data,
                'count': len(data)
            })

        except Exception as e:
            import traceback
            print(f"❌ Dialog table data error: {str(e)}")
            print(traceback.format_exc())
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _save_dialog_table_data(self, request):
        """
        Save data to dialog's own table
        POST body: {table_name, parent_id, data: {column1: value1, column2: value2}}
        """
        table_name = request.data.get('table_name')
        parent_id = request.data.get('parent_id')
        data = request.data.get('data', {})

        if not table_name:
            return Response(
                {'error': 'table_name parameter is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Build INSERT query
            columns = ['parent_id'] + list(data.keys())
            values = [parent_id] + list(data.values())
            placeholders = ', '.join(['%s' for _ in values])  # Use %s for PostgreSQL
            columns_str = ', '.join(columns)

            insert_sql = f"INSERT INTO {table_name} ({columns_str}) VALUES ({placeholders})"

            print(f"💾 Saving to {table_name}: {data}")

            with connections['default'].cursor() as cursor:
                cursor.execute(insert_sql, values)
                row_id = cursor.lastrowid

            print(f"✅ Saved row {row_id} to {table_name}")

            return Response({
                'success': True,
                'id': row_id,
                'message': 'Data saved successfully'
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            import traceback
            print(f"❌ Save dialog table data error: {str(e)}")
            print(traceback.format_exc())
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _process_new_columns(self, fields, table_id, dialog_instance=None):
        """
        Process fields with field_source='new_column' and create ColumnMetadata.
        For dialog columns, creates a separate table with FK to parent table.
        The signal will automatically create the database column.
        Returns updated fields list with column_mapping added.
        """
        print(f"\n🔍 _process_new_columns called: table_id={table_id}, dialog={dialog_instance}, fields={len(fields) if fields else 'None'}")

        if not fields:
            print(f"⚠️  Returning early: no fields")
            return fields

        # Determine target table for dialog columns
        target_table = None
        is_dialog_table = False

        if dialog_instance and any(f.get('field_source') == 'new_column' for f in fields):
            # Create dialog's own PHYSICAL table (no TableMetadata - won't show in sidebar)
            parent_table = TableMetadata.objects.get(id=table_id) if table_id else None
            dialog_table_name = f"{dialog_instance.dialog_name.lower().replace(' ', '_')}_data"

            print(f"  📋 Dialog detected with new columns, creating physical table: {dialog_table_name}")

            # Create physical table with FK to parent (NO TableMetadata)
            from django.db import connections
            db_alias = parent_table.database_alias if parent_table else 'default'

            with connections[db_alias].cursor() as cursor:
                # Check if table exists (PostgreSQL compatible)
                cursor.execute(f"SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '{dialog_table_name}'")
                table_exists = cursor.fetchone()

                if not table_exists:
                    # Create table with id and parent_id (FK to parent table)
                    create_table_sql = f"""
                    CREATE TABLE {dialog_table_name} (
                        id SERIAL PRIMARY KEY,
                        parent_id INTEGER,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                    )
                    """
                    cursor.execute(create_table_sql)
                    print(f"  ✅ Created physical table: {dialog_table_name}")

                    # Add FK if parent table exists
                    if parent_table:
                        print(f"  ℹ️  Parent table: {parent_table.table_name} (FK via parent_id)")
                else:
                    print(f"  ℹ️  Physical table already exists: {dialog_table_name}")

            # Update dialog's own_table_name
            dialog_instance.own_table_name = dialog_table_name
            dialog_instance.save(update_fields=['own_table_name'])

            target_table = None  # Dialog columns don't have a table (table=null)
            is_dialog_table = True
        elif table_id:
            # Use specified table
            target_table = TableMetadata.objects.get(id=table_id)
        else:
            print(f"⚠️  No target table specified")
            return fields

        updated_fields = []

        for idx, field in enumerate(fields):
            field_source = field.get('field_source')
            field_name = field.get('name')
            print(f"  📋 Field {idx + 1}/{len(fields)}: name={field_name}, field_source={field_source}")

            if field_source == 'new_column':
                print(f"    ✅ Processing as new_column")
                # Get new column definition
                col_def = field.get('new_column_definition', {})
                print(f"    📝 new_column_definition: {col_def}")

                if col_def:
                    print(f"    ✅ Has col_def, proceeding...")
                    try:
                        column_name = col_def.get('column_name')

                        if target_table:
                            print(f"    🔍 Looking for column: {column_name} in table: {target_table.table_name}")
                        else:
                            print(f"    🔍 Looking for dialog column: {column_name} (table=null)")

                        # Check if column already exists
                        if target_table:
                            existing_column = ColumnMetadata.objects.filter(
                                table=target_table,
                                column_name=column_name
                            ).first()
                        else:
                            # For dialog columns, check by column_name and ui_id
                            existing_column = ColumnMetadata.objects.filter(
                                table__isnull=True,
                                column_name=column_name,
                                ui_id=field.get('integration_id')
                            ).first()

                        if existing_column:
                            # Column already exists, just add column_mapping
                            print(f"    ℹ️  Column {column_name} already exists (id={existing_column.id}), using existing column")
                            new_column = existing_column
                        else:
                            print(f"    🆕 Column doesn't exist, creating new...")
                            # Map input_type to data_type if needed
                            data_type_map = {
                                'text': 'string',
                                'email': 'email',
                                'password': 'string',
                                'number': 'number',
                                'date': 'date',
                                'datetime-local': 'datetime',
                                'checkbox': 'boolean',
                                'select': 'string',
                                'textarea': 'string',
                            }

                            input_type = col_def.get('input_type', 'text')
                            data_type = data_type_map.get(input_type, 'string')

                            # Create ColumnMetadata (signal will create DB column)
                            print(f"    📦 Creating ColumnMetadata with:")
                            print(f"       - column_name: {column_name}")
                            print(f"       - display_name: {col_def.get('display_name')}")
                            print(f"       - data_type: {data_type}")
                            print(f"       - input_type: {input_type}")

                            # Get order number
                            if target_table:
                                order = ColumnMetadata.objects.filter(table=target_table).count() + 1
                            else:
                                # For dialog columns, use a simple counter
                                order = ColumnMetadata.objects.filter(table__isnull=True).count() + 1

                            # Create ColumnMetadata (with signal disabled for dialog columns)
                            from django.db.models.signals import post_save
                            from apps.metadata.signals import auto_sync_column

                            # Temporarily disconnect signal for dialog columns
                            should_disconnect = is_dialog_table
                            if should_disconnect:
                                post_save.disconnect(auto_sync_column, sender=ColumnMetadata)

                            new_column = ColumnMetadata.objects.create(
                                table=target_table,  # Can be None for dialog columns
                                column_name=column_name,
                                display_name=col_def.get('display_name', ''),
                                data_type=data_type,
                                input_type=input_type,
                                integration_id=field.get('integration_id', f"COL_{column_name}"),
                                ui_id=field.get('integration_id', f"UI_{column_name}"),
                                is_visible_in_table=True,
                                is_visible_in_form=col_def.get('is_visible_in_form', True),
                                is_required=col_def.get('is_required', False),
                                is_sortable=True,
                                is_filterable=True,
                                max_length=col_def.get('max_length'),
                                default_value=col_def.get('default_value', ''),
                                order=order
                            )

                            # Reconnect signal
                            if should_disconnect:
                                post_save.connect(auto_sync_column, sender=ColumnMetadata)

                            # Manually add column to dialog table
                            if is_dialog_table and dialog_instance and dialog_instance.own_table_name:
                                from django.db import connections

                                # Map data types
                                type_map = {
                                    'string': 'TEXT',
                                    'number': 'REAL',
                                    'integer': 'INTEGER',
                                    'boolean': 'INTEGER',
                                    'date': 'TEXT',
                                    'datetime': 'TEXT',
                                    'email': 'TEXT',
                                }

                                sql_type = type_map.get(data_type, 'TEXT')
                                db_alias = dialog_instance.table.database_alias if dialog_instance.table else 'default'

                                with connections[db_alias].cursor() as cursor:
                                    try:
                                        alter_sql = f"ALTER TABLE {dialog_instance.own_table_name} ADD COLUMN {column_name} {sql_type}"
                                        cursor.execute(alter_sql)
                                        print(f"    ✅ Added column {column_name} to {dialog_instance.own_table_name}")
                                    except Exception as e:
                                        print(f"    ⚠️ Column might already exist: {e}")

                            if target_table:
                                print(f"    ✅ Created new column: {new_column.column_name} (id={new_column.id}) for table {target_table.table_name}")
                            else:
                                print(f"    ✅ Created new dialog column: {new_column.column_name} (id={new_column.id}, table=null)")

                        # Update field with column_mapping (for both new and existing columns)
                        print(f"    📌 Adding column_mapping to field")
                        field['column_mapping'] = {
                            'column_id': new_column.id,
                            'column_name': new_column.column_name,
                            'table_id': target_table.id if target_table else None,
                            'is_dialog_table': is_dialog_table
                        }
                        field['ui_id'] = new_column.ui_id
                        print(f"    ✅ Field updated with column_mapping: {field['column_mapping']}")

                    except TableMetadata.DoesNotExist:
                        print(f"    ❌ Table not found")
                    except Exception as e:
                        print(f"    ❌ Error creating column: {str(e)}")
                        import traceback
                        traceback.print_exc()
                else:
                    print(f"    ⚠️  No col_def found for new_column field!")

            updated_fields.append(field)

        return updated_fields

    def create(self, request, *args, **kwargs):
        """Override create to process new columns and auto-create dialog buttons"""
        from apps.metadata.models import ButtonMetadata

        data = request.data.copy()

        # Auto-generate integration_id if not provided
        if not data.get('integration_id') and data.get('dialog_name'):
            data['integration_id'] = f"DLG_{data.get('dialog_name').upper()}"

        # Create dialog first
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        dialog_instance = serializer.instance

        # Process new columns after creating dialog (so we have dialog_instance)
        fields = data.get('fields', [])
        table_id = data.get('table')

        if fields:
            updated_fields = self._process_new_columns(fields, table_id, dialog_instance)
            # Update dialog with new fields data
            dialog_instance.fields = updated_fields
            dialog_instance.save(update_fields=['fields'])

        # Auto-create Save and Delete buttons if this is a FORM dialog
        # FORM Dialog = has fields or dialog_fields, TABLO Dialog = only has linked_table without fields

        # Check for fields in both 'fields' (from request) and 'dialog_fields' (from model)
        has_fields = False
        if fields:
            has_fields = True
            print(f"📝 Dialog has 'fields' from request: {len(fields)} fields")
        elif hasattr(dialog_instance, 'dialog_fields') and dialog_instance.dialog_fields.exists():
            has_fields = True
            print(f"📝 Dialog has 'dialog_fields' from model: {dialog_instance.dialog_fields.count()} fields")

        # Get linked table - could be from linked_table or table field
        parent_table = dialog_instance.linked_table or dialog_instance.table

        # AUTO-DETECT: If no linked_table but has dialog_fields, get table from first field
        if not parent_table and has_fields and hasattr(dialog_instance, 'dialog_fields'):
            first_field = dialog_instance.dialog_fields.first()
            if first_field and hasattr(first_field, 'table') and first_field.table:
                parent_table = first_field.table
                print(f"🔍 Auto-detected parent table from first dialog_field: {parent_table.table_name} (ID: {parent_table.id})")
                # ℹ️  IMPORTANT: Do NOT set linked_table on FORM dialogs!
                # For FORM dialogs, linked_table should remain NULL (only buttons use data_table)
                # For TABLE dialogs, linked_table should be set explicitly by user
                print(f"   ℹ️  Form dialog - linked_table stays NULL (only buttons get data_table)")

        if has_fields and parent_table:
            print(f"🔧 Auto-creating dialog buttons for FORM dialog: {dialog_instance.dialog_name}")
            print(f"   Data table: {parent_table.table_name} (ID: {parent_table.id})")
            print(f"   ℹ️  Dialog buttons don't need positioning table (table=NULL)")

            # Create "Kaydet" (Save) button
            try:
                save_button = ButtonMetadata.objects.create(
                    table=None,                  # Dialog butonları konumlandırma tablosu gerektirmez
                    data_table=parent_table,     # Veri işleme: Parent tablo
                    button_name=f"save_{dialog_instance.dialog_name}",
                    display_text="Kaydet",
                    button_type="dialog_button",
                    button_style="primary",  # Mavi
                    icon="save",
                    display_mode="icon_text",
                    function_name="save_dialog_record",
                    button_action_type="default",
                    button_action_types=["default"],
                    related_dialog=dialog_instance,
                    action_type="save_record",
                    icon_class="save",
                    order=1
                )
                print(f"  ✅ Created Save button: {save_button.button_name} (ID: {save_button.id})")
            except Exception as e:
                print(f"  ❌ Failed to create Save button: {str(e)}")
                import traceback
                print(traceback.format_exc())

            # Create "Sil" (Delete) button
            try:
                delete_button = ButtonMetadata.objects.create(
                    table=None,                  # Dialog butonları konumlandırma tablosu gerektirmez
                    data_table=parent_table,     # Veri işleme: Parent tablo
                    button_name=f"delete_{dialog_instance.dialog_name}",
                    display_text="Sil",
                    button_type="dialog_button",
                    button_style="danger",  # Kırmızı
                    icon="trash-2",
                    display_mode="icon_text",
                    function_name="delete_dialog_record",
                    button_action_type="default",
                    button_action_types=["default"],
                    related_dialog=dialog_instance,
                    action_type="delete_record",
                    icon_class="trash-2",
                    order=2
                )
                print(f"  ✅ Created Delete button: {delete_button.button_name} (ID: {delete_button.id})")
            except Exception as e:
                print(f"  ❌ Failed to create Delete button: {str(e)}")
                import traceback
                print(traceback.format_exc())
        else:
            if parent_table and not has_fields:
                print(f"ℹ️  TABLO dialog detected: {dialog_instance.dialog_name} - Skipping button creation")
            elif not parent_table:
                print(f"⚠️  No parent table (linked_table or table) found for dialog: {dialog_instance.dialog_name} - Cannot create buttons")

        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        """Override update to process new columns"""
        print(f"\n🔄 DialogMetadataViewSet.update() called")
        print(f"   Request data keys: {list(request.data.keys())}")

        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        data = request.data.copy()

        print(f"   📊 Dialog ID: {instance.id}")
        print(f"   📊 Dialog Name: {instance.dialog_name}")

        # Update dialog first
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        # Process new columns after updating dialog
        fields = data.get('fields', [])
        table_id = data.get('table')

        print(f"   📊 Table ID: {table_id}")
        print(f"   📊 Fields count: {len(fields) if fields else 0}")

        if fields:
            # Only process fields that don't have column_mapping yet (new columns)
            new_fields_to_process = [
                f for f in fields
                if f.get('field_source') == 'new_column' and not f.get('column_mapping')
            ]

            if new_fields_to_process:
                print(f"   🔄 Processing {len(new_fields_to_process)} NEW columns...")
                updated_new_fields = self._process_new_columns(new_fields_to_process, table_id, instance)

                # Merge back with existing fields
                updated_fields = []
                new_fields_map = {f.get('name'): f for f in updated_new_fields}

                for field in fields:
                    if field.get('name') in new_fields_map:
                        updated_fields.append(new_fields_map[field.get('name')])
                    else:
                        updated_fields.append(field)

                # Update dialog with new fields data
                instance.fields = updated_fields
                instance.save(update_fields=['fields'])
                print(f"   ✅ Processed {len(new_fields_to_process)} new columns")
            else:
                print(f"   ℹ️  No new columns to process (all have column_mapping)")
        else:
            print(f"   ⚠️  No fields to process")

        print(f"   ✅ Dialog updated successfully\n")

        # Refresh instance to get latest data
        instance.refresh_from_db()
        return Response(self.get_serializer(instance).data)

    @action(detail=True, methods=['get'], url_path='filter-columns')
    def filter_columns(self, request, pk=None):
        """
        Get available filter columns for a dialog.
        Returns columns from the dialog's linked table (or parent if child table).

        GET /api/metadata/dialogs/{dialog_id}/filter-columns/

        Response:
        {
            "table_id": 33,
            "table_name": "records",
            "is_child": false,
            "columns": [
                {"column_name": "id", "display_name": "ID", "data_type": "number"},
                {"column_name": "plaka", "display_name": "Plaka", "data_type": "string"},
                ...
            ]
        }
        """
        dialog = self.get_object()

        if not dialog.linked_table:
            # Dialog has no linked table - return empty response
            return Response({
                'table_id': None,
                'table_name': None,
                'display_name': None,
                'is_child': False,
                'columns': []
            })

        linked_table = dialog.linked_table

        # Determine which table's columns to return
        if linked_table.is_child and linked_table.parent_table:
            # Child table - return parent's columns
            target_table = linked_table.parent_table
        else:
            # Parent/independent table - return its own columns
            target_table = linked_table

        # Get columns
        columns = target_table.columns.all().values(
            'column_name',
            'display_name',
            'data_type',
            'input_type'
        )

        return Response({
            'table_id': target_table.id,
            'table_name': target_table.table_name,
            'display_name': target_table.display_name,
            'is_child': linked_table.is_child,
            'columns': list(columns)
        })


class ActionMappingViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing action mappings (reactive connections between UI elements)
    """
    queryset = ActionMapping.objects.all()
    serializer_class = ActionMappingSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by source_id
        source_id = self.request.query_params.get('source_id')
        if source_id:
            queryset = queryset.filter(source_id=source_id)

        # Filter by target_id
        target_id = self.request.query_params.get('target_id')
        if target_id:
            queryset = queryset.filter(target_id=target_id)

        # Filter by action_type
        action_type = self.request.query_params.get('action_type')
        if action_type:
            queryset = queryset.filter(action_type=action_type)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset.order_by('source_id', 'order')

    @action(detail=False, methods=['post'])
    def trigger(self, request):
        """
        Trigger reactive events
        POST /api/metadata/action-mappings/trigger/

        Body:
        {
            "source_id": "BTN_table_save",
            "event_type": "click",
            "input_data": {...},
            "context_data": {"COL_table_price": 100, ...}
        }
        """
        source_id = request.data.get('source_id')
        event_type = request.data.get('event_type', 'click')
        input_data = request.data.get('input_data', {})
        context_data = request.data.get('context_data', {})

        if not source_id:
            return Response(
                {'error': 'source_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Execute reactive engine
        engine = ReactiveEngine(user=request.user, db_alias='default')
        results = engine.trigger_event(
            source_id=source_id,
            event_type=event_type,
            input_data=input_data,
            context_data=context_data
        )

        return Response({
            'success': True,
            'results': results,
            'count': len(results)
        })


class CalculationRuleViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing calculation rules
    """
    queryset = CalculationRule.objects.all()
    serializer_class = CalculationRuleSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by target_id
        target_id = self.request.query_params.get('target_id')
        if target_id:
            queryset = queryset.filter(target_id=target_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset

    @action(detail=True, methods=['post'])
    def execute(self, request, pk=None):
        """
        Execute a calculation rule
        POST /api/metadata/calculation-rules/{id}/execute/

        Body:
        {
            "context_data": {"COL_table_price": 100, "COL_table_qty": 5, ...}
        }
        """
        rule = self.get_object()
        context_data = request.data.get('context_data', {})

        from .reactive_engine import CalculationEngine
        calc_engine = CalculationEngine(context_data)

        try:
            result = calc_engine.execute_calculation(rule)
            return Response({
                'success': True,
                'result': result,
                'target_id': rule.target_id
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class ConditionalRuleViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing conditional rules
    """
    queryset = ConditionalRule.objects.all()
    serializer_class = ConditionalRuleSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by condition_id
        condition_id = self.request.query_params.get('condition_id')
        if condition_id:
            queryset = queryset.filter(condition_id=condition_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset

    @action(detail=True, methods=['post'])
    def evaluate(self, request, pk=None):
        """
        Evaluate a conditional rule
        POST /api/metadata/conditional-rules/{id}/evaluate/

        Body:
        {
            "context_data": {"COL_table_price": 100, ...}
        }
        """
        rule = self.get_object()
        context_data = request.data.get('context_data', {})

        from .reactive_engine import ConditionalEngine
        cond_engine = ConditionalEngine(context_data)

        try:
            result = cond_engine.evaluate_condition(rule)
            return Response({
                'success': True,
                'condition_met': result,
                'rule_name': rule.rule_name
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class ActionLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing action logs (read-only)
    """
    queryset = ActionLog.objects.all()
    serializer_class = ActionLogSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by user
        user_id = self.request.query_params.get('user_id')
        if user_id:
            queryset = queryset.filter(user_id=user_id)

        # Filter by source_id
        source_id = self.request.query_params.get('source_id')
        if source_id:
            queryset = queryset.filter(source_id=source_id)

        # Filter by target_id
        target_id = self.request.query_params.get('target_id')
        if target_id:
            queryset = queryset.filter(target_id=target_id)

        # Filter by success
        success = self.request.query_params.get('success')
        if success is not None:
            queryset = queryset.filter(success=success.lower() == 'true')

        # Limit results (default 100)
        limit = self.request.query_params.get('limit', 100)
        try:
            limit = int(limit)
            queryset = queryset[:limit]
        except ValueError:
            pass

        return queryset


class ErrorLogViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing error logs
    """
    queryset = ErrorLog.objects.all()
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        # Use simplified serializer for regular users
        if self.request.user and not self.request.user.is_staff:
            return ErrorLogUserSerializer
        return ErrorLogSerializer

    def get_queryset(self):
        queryset = super().get_queryset()

        # Regular users only see their own errors
        if self.request.user and not self.request.user.is_staff:
            queryset = queryset.filter(user=self.request.user)

        # Filter by user
        user_id = self.request.query_params.get('user_id')
        if user_id:
            queryset = queryset.filter(user_id=user_id)

        # Filter by severity
        severity = self.request.query_params.get('severity')
        if severity:
            queryset = queryset.filter(severity=severity)

        # Filter by source_id
        source_id = self.request.query_params.get('source_id')
        if source_id:
            queryset = queryset.filter(source_id=source_id)

        # Filter by resolved status
        is_resolved = self.request.query_params.get('is_resolved')
        if is_resolved is not None:
            queryset = queryset.filter(is_resolved=is_resolved.lower() == 'true')

        # Limit results (default 100)
        limit = self.request.query_params.get('limit', 100)
        try:
            limit = int(limit)
            queryset = queryset[:limit]
        except ValueError:
            pass

        return queryset

    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        """
        Mark an error as resolved
        POST /api/metadata/error-logs/{id}/resolve/

        Body:
        {
            "notes": "Fixed by updating the function"
        }
        """
        error_log = self.get_object()
        notes = request.data.get('notes', '')

        from django.utils import timezone
        error_log.is_resolved = True
        error_log.resolved_by = request.user
        error_log.resolved_at = timezone.now()
        error_log.notes = notes
        error_log.save()

        serializer = self.get_serializer(error_log)
        return Response(serializer.data)


class IntegrationViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing data integrations.
    Provides CRUD operations for integrations and execution endpoints.
    """
    queryset = Integration.objects.all()
    serializer_class = IntegrationSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by target type
        target_type = self.request.query_params.get('target_type')
        if target_type:
            queryset = queryset.filter(target_type=target_type)

        # Filter by target table
        target_table_id = self.request.query_params.get('target_table')
        if target_table_id:
            queryset = queryset.filter(target_table_id=target_table_id)

        # Filter by target dialog
        target_dialog_id = self.request.query_params.get('target_dialog')
        if target_dialog_id:
            queryset = queryset.filter(target_dialog_id=target_dialog_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        # Filter by method
        method = self.request.query_params.get('method')
        if method:
            queryset = queryset.filter(method=method)

        return queryset.order_by('-created_at')

    @action(detail=True, methods=['post'])
    def execute(self, request, pk=None):
        """
        Execute an integration manually
        POST /api/metadata/integrations/{id}/execute/

        Body:
        {
            "row_id": 1,  # Optional: for row-specific execution
            "row_data": {...}  # Optional: current row data for context
        }
        """
        integration = self.get_object()
        row_id = request.data.get('row_id')
        row_data = request.data.get('row_data', {})

        try:
            # Use IntegrationService to execute the integration
            service = IntegrationService()
            result = service.execute_integration(
                integration=integration,
                row_id=row_id,
                row_data=row_data
            )

            return Response({
                'success': True,
                'result': result,
                'integration_id': integration.id,
                'integration_name': integration.name
            })
        except Exception as e:
            # Log error
            integration.last_error = str(e)
            integration.error_count += 1
            integration.save()

            return Response(
                {
                    'success': False,
                    'error': str(e),
                    'integration_id': integration.id
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['post'])
    def execute_for_record(self, request):
        """
        Execute all relevant integrations for a specific record
        POST /api/metadata/integrations/execute_for_record/

        Body:
        {
            "table_name": "employees",
            "row_id": 1,
            "row_data": {...},
            "trigger": "on_load"  # Optional: filter by trigger type
        }
        """
        table_name = request.data.get('table_name')
        row_id = request.data.get('row_id')
        row_data = request.data.get('row_data', {})
        trigger = request.data.get('trigger')

        if not table_name:
            return Response(
                {'error': 'table_name is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Get table metadata
            table_meta = TableMetadata.objects.get(table_name=table_name)

            # Get active integrations for this table
            integrations = Integration.objects.filter(
                target_type='table',
                target_table=table_meta,
                is_active=True
            )

            # Filter by trigger if specified
            if trigger:
                integrations = integrations.filter(trigger=trigger)

            # Execute all integrations
            results = {}
            errors = {}
            service = IntegrationService()

            for integration in integrations:
                try:
                    result = service.execute_integration(
                        integration=integration,
                        row_id=row_id,
                        row_data=row_data
                    )
                    results[integration.column_field_name] = result
                except Exception as e:
                    errors[integration.column_field_name] = str(e)

            return Response({
                'success': True,
                'results': results,
                'errors': errors,
                'count': len(results)
            })

        except TableMetadata.DoesNotExist:
            return Response(
                {'error': f'Table {table_name} not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class AppCustomizationViewSet(viewsets.ModelViewSet):
    """
    API endpoint for app customization settings (singleton)
    GET /api/metadata/customization/ - Get settings
    PUT /api/metadata/customization/1/ - Update settings
    POST /api/metadata/customization/ - Update settings (also works for updates)
    POST /api/metadata/customization/1/clear_image/ - Clear a specific image field
    """
    from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

    queryset = AppCustomization.objects.all()
    serializer_class = AppCustomizationSerializer
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def list(self, request, *args, **kwargs):
        """Always return the singleton instance"""
        settings = AppCustomization.get_settings()
        serializer = self.get_serializer(settings)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        """Override create to update singleton instead"""
        import json
        import logging
        logger = logging.getLogger(__name__)

        settings = AppCustomization.get_settings()

        # Handle FormData - convert QueryDict to regular dict
        if hasattr(request.data, 'dict'):
            data = request.data.dict()
        elif hasattr(request.data, 'copy'):
            data = dict(request.data.copy())
        else:
            data = dict(request.data)

        logger.info(f"Customization update - raw data keys: {list(data.keys())}")

        # Handle theme_colors if it comes as a string (from FormData)
        if 'theme_colors' in data:
            theme_val = data['theme_colors']
            if isinstance(theme_val, str):
                try:
                    data['theme_colors'] = json.loads(theme_val)
                except json.JSONDecodeError as e:
                    logger.error(f"Failed to parse theme_colors: {e}")
                    data['theme_colors'] = {}

        # Convert numeric string fields to integers
        for field in ['sidebar_button_size', 'sidebar_icon_size', 'header_logo_size']:
            if field in data and isinstance(data[field], str):
                try:
                    data[field] = int(data[field])
                except (ValueError, TypeError):
                    pass

        logger.info(f"Customization update - processed data: {data}")

        serializer = self.get_serializer(settings, data=data, partial=True)
        if not serializer.is_valid():
            logger.error(f"Serializer errors: {serializer.errors}")
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        serializer.save()
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def clear_image(self, request, pk=None):
        """
        Clear a specific image field
        POST /api/metadata/customization/1/clear_image/
        Body: {"field": "header_logo_image"}
        """
        import os
        settings = AppCustomization.get_settings()
        field_name = request.data.get('field')

        # Valid image field names
        valid_fields = [
            'header_logo_image',
            'sidebar_home_image',
            'sidebar_yonetim_image',
            'sidebar_sistem_image',
            'sidebar_sayfalarim_image'
        ]

        if field_name not in valid_fields:
            return Response(
                {'error': f'Invalid field. Must be one of: {", ".join(valid_fields)}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get current file and delete if exists
        current_file = getattr(settings, field_name)
        if current_file:
            try:
                if os.path.isfile(current_file.path):
                    os.remove(current_file.path)
            except Exception:
                pass  # File might not exist

        # Clear the field
        setattr(settings, field_name, None)
        settings.save()

        serializer = self.get_serializer(settings)
        return Response(serializer.data)


class FieldMetadataViewSet(viewsets.ModelViewSet):
    """
    API endpoint for reusable input field metadata
    GET /api/metadata/fields/ - List all fields
    POST /api/metadata/fields/ - Create new field
    GET /api/metadata/fields/{id}/ - Get field detail
    PUT /api/metadata/fields/{id}/ - Update field
    DELETE /api/metadata/fields/{id}/ - Delete field
    """
    from .models import FieldMetadata
    from .serializers import FieldMetadataSerializer, FieldMetadataListSerializer

    queryset = FieldMetadata.objects.all()
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        """Use list serializer for list action, detail serializer for others"""
        if self.action == 'list':
            return FieldMetadataListSerializer
        return FieldMetadataSerializer

    def get_queryset(self):
        """
        Filter fields by table or dialog if provided
        """
        queryset = FieldMetadata.objects.all()

        # Filter by table
        table_id = self.request.query_params.get('table', None)
        if table_id:
            queryset = queryset.filter(table_id=table_id)

        # Filter by dialog
        dialog_id = self.request.query_params.get('dialog', None)
        if dialog_id:
            queryset = queryset.filter(dialogs__id=dialog_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active', None)
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset.distinct()

    @action(detail=False, methods=['get'])
    def by_table(self, request):
        """Get all fields for a specific table"""
        table_name = request.query_params.get('table_name')
        if not table_name:
            return Response({'error': 'table_name parameter is required'}, status=400)

        fields = FieldMetadata.objects.filter(table__table_name=table_name, is_active=True)
        serializer = self.get_serializer(fields, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def by_dialog(self, request):
        """Get all fields used in a specific dialog"""
        dialog_name = request.query_params.get('dialog_name')
        if not dialog_name:
            return Response({'error': 'dialog_name parameter is required'}, status=400)

        fields = FieldMetadata.objects.filter(dialogs__dialog_name=dialog_name, is_active=True)
        serializer = self.get_serializer(fields, many=True)
        return Response(serializer.data)


@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def row_metadata_view(request):
    """
    Get or update metadata for table rows

    GET /api/metadata/row-metadata/?table_name=XXX&row_ids=1,2,3
    Returns metadata for specified rows

    POST /api/metadata/row-metadata/
    Body: {
        "table_name": "XXX",
        "row_id": 123,
        "metadata": {"confirmed_droplists": {"depo": true}}
    }
    Creates or updates metadata for a row
    """
    from .models import RowMetadata

    if request.method == 'GET':
        table_name = request.GET.get('table_name')
        row_ids_str = request.GET.get('row_ids', '')

        if not table_name:
            return Response({'error': 'table_name is required'}, status=400)

        if row_ids_str:
            row_ids = [int(id.strip()) for id in row_ids_str.split(',') if id.strip()]
            metadata_objs = RowMetadata.objects.filter(
                table_name=table_name,
                row_id__in=row_ids
            )
        else:
            metadata_objs = RowMetadata.objects.filter(table_name=table_name)

        result = {}
        for obj in metadata_objs:
            result[obj.row_id] = obj.metadata

        return Response(result)

    elif request.method == 'POST':
        table_name = request.data.get('table_name')
        row_id = request.data.get('row_id')
        metadata = request.data.get('metadata', {})

        if not table_name or row_id is None:
            return Response({'error': 'table_name and row_id are required'}, status=400)

        obj, created = RowMetadata.objects.update_or_create(
            table_name=table_name,
            row_id=row_id,
            defaults={'metadata': metadata}
        )

        return Response({
            'status': 'success',
            'created': created,
            'metadata': obj.metadata
        })


class SharedTableGroupViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing shared table groups.
    Allows multiple tables to share the same database table.
    """
    queryset = SharedTableGroup.objects.all()
    serializer_class = SharedTableGroupSerializer
    permission_classes = [AllowAny]

    def destroy(self, request, *args, **kwargs):
        """
        Delete a shared table group and unlink all associated tables.
        Optionally delete the shared database table.
        """
        import logging
        logger = logging.getLogger(__name__)

        shared_group = self.get_object()
        shared_db_table_name = shared_group.shared_db_table_name
        database_alias = shared_group.database_alias

        # Check if we should delete the actual database table
        delete_db_table = request.query_params.get('delete_db_table', 'false').lower() == 'true'

        try:
            # 1. Unlink all tables from this shared group
            tables = TableMetadata.objects.filter(shared_table_group=shared_group)
            for table in tables:
                table.shared_table_group = None
                table.table_config = None  # Clear table config
                table.save()
                logger.info(f"✅ Unlinked table: {table.display_name}")

            # 2. Delete all column overrides associated with this group's tables
            from .models import ColumnOverride
            ColumnOverride.objects.filter(table__in=tables).delete()
            logger.info(f"✅ Deleted column overrides")

            # 3. Optionally delete the shared database table
            if delete_db_table:
                try:
                    with connections[database_alias].cursor() as cursor:
                        cursor.execute(f'DROP TABLE IF EXISTS {shared_db_table_name}')
                        logger.info(f"✅ Deleted database table: {shared_db_table_name}")
                except Exception as e:
                    logger.warning(f"⚠️ Could not delete database table {shared_db_table_name}: {e}")

            # 4. Delete the shared group record
            shared_group.delete()
            logger.info(f"✅ Deleted shared table group: {shared_group.group_name}")

            return Response({
                'status': 'success',
                'message': 'Ortak tablo grubu başarıyla silindi'
            }, status=status.HTTP_200_OK)

        except Exception as e:
            logger.error(f"❌ Error deleting shared table group: {e}")
            return Response({
                'status': 'error',
                'message': f'Silme sırasında hata oluştu: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def update(self, request, *args, **kwargs):
        """
        Update shared table group details (name, description).
        """
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        return Response({
            'status': 'success',
            'message': 'Ortak tablo grubu güncellendi',
            'data': serializer.data
        })


@api_view(['POST'])
@permission_classes([AllowAny])
def analyze_table_compatibility(request):
    """
    Analyze compatibility between multiple tables for merging.

    Request body:
    {
        "table_ids": [1, 2, 3]
    }

    Response:
    {
        "status": "success",
        "column_mismatches": [...],
        "sorting_conflicts": [...],
        "integration_conflicts": [...],
        "recommendations": [...]
    }
    """
    import difflib

    table_ids = request.data.get('table_ids', [])

    if not table_ids or len(table_ids) < 2:
        return Response({
            'status': 'error',
            'message': 'En az 2 tablo seçmelisiniz'
        }, status=status.HTTP_400_BAD_REQUEST)

    tables = TableMetadata.objects.filter(id__in=table_ids).prefetch_related('columns', 'integrations')

    if tables.count() != len(table_ids):
        return Response({
            'status': 'error',
            'message': 'Bazı tablolar bulunamadı'
        }, status=status.HTTP_404_NOT_FOUND)

    # Collect all columns from all tables
    all_columns = {}
    for table in tables:
        for column in table.columns.all():
            col_name = column.column_name
            if col_name not in all_columns:
                all_columns[col_name] = []
            all_columns[col_name].append({
                'table_id': table.id,
                'table_name': table.table_name,
                'table_display_name': table.display_name,
                'column_id': column.id,
                'data_type': column.data_type,
                'input_type': column.input_type,
                'is_required': column.is_required,
                'is_dropdown': column.is_dropdown,
                'is_status_column': column.is_status_column
            })

    # Analyze mismatches
    column_mismatches = []

    # 1. Missing columns - columns that exist in some tables but not all
    for col_name, instances in all_columns.items():
        if len(instances) != len(tables):
            missing_in = [
                {
                    'id': table.id,
                    'table_name': table.table_name,
                    'display_name': table.display_name
                }
                for table in tables
                if table.id not in [inst['table_id'] for inst in instances]
            ]

            # Get column details from one of the existing instances
            existing_instance = instances[0]

            column_mismatches.append({
                'type': 'missing',
                'column_name': col_name,
                'suggestion': 'add',
                'missing_in': missing_in,
                'existing_in': [
                    {
                        'id': inst['table_id'],
                        'table_name': inst['table_name'],
                        'display_name': inst['table_display_name']
                    }
                    for inst in instances
                ],
                'column_details': {
                    'data_type': existing_instance['data_type'],
                    'input_type': existing_instance['input_type'],
                    'is_required': existing_instance['is_required']
                }
            })

    # 2. Type mismatches - columns with same name but different types
    for col_name, instances in all_columns.items():
        if len(instances) == len(tables):  # Column exists in all tables
            data_types = set(inst['data_type'] for inst in instances)
            input_types = set(inst['input_type'] for inst in instances)

            if len(data_types) > 1 or len(input_types) > 1:
                column_mismatches.append({
                    'type': 'type_mismatch',
                    'column_name': col_name,
                    'suggestion': 'fix_type',
                    'instances': instances,
                    'message': f"Kolon tipi uyuşmazlığı: {', '.join(data_types)}"
                })

    # 3. Column name similarity analysis (durum vs statü)
    # Only suggest similarity for columns that DON'T exist in all tables
    similarity_suggestions = []

    # Get columns that are missing in at least one table
    missing_column_names = {
        col_name for col_name, instances in all_columns.items()
        if len(instances) != len(tables)
    }

    for i, name1 in enumerate(missing_column_names):
        for name2 in missing_column_names:
            if name1 >= name2:  # Avoid duplicates and self-comparison
                continue

            ratio = difflib.SequenceMatcher(None, name1.lower(), name2.lower()).ratio()

            if ratio >= 0.7 and ratio < 1.0:  # 70-99% similar
                # Check if they exist in different tables (potential merge candidates)
                tables1 = {inst['table_id'] for inst in all_columns[name1]}
                tables2 = {inst['table_id'] for inst in all_columns[name2]}

                # Only suggest if they don't overlap (different tables)
                if not tables1.intersection(tables2):
                    similarity_suggestions.append({
                        'type': 'similar_names',
                        'column1': name1,
                        'column2': name2,
                        'similarity': round(ratio * 100, 1),
                        'suggestion': 'merge',
                        'message': f"'{name1}' ve '{name2}' kolonları benzer görünüyor ve farklı tablolarda (%{round(ratio * 100, 1)} benzerlik)"
                    })

    # Sorting conflicts
    sorting_conflicts = []
    sort_configs = {}

    for table in tables:
        sort_key = f"{table.default_sort_column or 'id'}_{table.default_sort_order}"
        if sort_key not in sort_configs:
            sort_configs[sort_key] = []
        sort_configs[sort_key].append({
            'table_id': table.id,
            'table_name': table.table_name,
            'display_name': table.display_name,
            'sort_column': table.default_sort_column or 'id',
            'sort_order': table.default_sort_order
        })

    if len(sort_configs) > 1:
        sorting_conflicts.append({
            'type': 'sorting',
            'message': 'Tablolar farklı sıralama ayarlarına sahip',
            'configurations': list(sort_configs.values())
        })

    # Integration conflicts (column-level integrations)
    integration_conflicts = []
    column_integrations = {}

    for table in tables:
        for integration in table.integrations.filter(target_type='table'):
            col_field = integration.column_field_name
            if col_field not in column_integrations:
                column_integrations[col_field] = []
            column_integrations[col_field].append({
                'table_id': table.id,
                'table_name': table.table_name,
                'display_name': table.display_name,
                'integration_id': integration.id,
                'integration_name': integration.name,
                'function_name': integration.function_name,
                'method': integration.method
            })

    for col_field, integrations in column_integrations.items():
        if len(integrations) > 1:
            # Check if they use different functions
            functions = set(integ['function_name'] for integ in integrations if integ['function_name'])
            if len(functions) > 1:
                integration_conflicts.append({
                    'type': 'integration',
                    'column_field': col_field,
                    'message': f"'{col_field}' kolonu farklı entegrasyonlara sahip",
                    'integrations': integrations,
                    'suggestion': 'Ortak tablo için tek bir entegrasyon seçilmelidir'
                })

    return Response({
        'status': 'success',
        'tables_analyzed': len(tables),
        'column_mismatches': column_mismatches,
        'similarity_suggestions': similarity_suggestions,
        'sorting_conflicts': sorting_conflicts,
        'integration_conflicts': integration_conflicts,
        'has_issues': len(column_mismatches) > 0 or len(sorting_conflicts) > 0 or len(integration_conflicts) > 0
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def create_shared_table(request):
    """
    Create a shared table group and merge multiple tables.

    Request body:
    {
        "group_name": "Kayıt İşlemleri Ortak",
        "shared_db_table_name": "ortak_kayitlar",
        "table_ids": [1, 2, 3],
        "column_mappings": {
            "durum": "statü"  // Map column names if needed
        },
        "column_overrides": {
            "1": {  // table_id
                "k2": {"is_editable": false, "is_visible_in_table": true}
            }
        },
        "table_configs": {
            "1": {
                "description": "A tablosu için açıklama",
                "sort_column": "created_at",
                "sort_order": "desc"
            }
        },
        "delete_existing_data": true
    }
    """
    import logging
    logger = logging.getLogger(__name__)

    # Extract request data
    group_name = request.data.get('group_name')
    shared_db_table_name = request.data.get('shared_db_table_name')
    table_ids = request.data.get('table_ids', [])
    column_mappings = request.data.get('column_mappings', {})
    column_overrides = request.data.get('column_overrides', {})
    table_configs = request.data.get('table_configs', {})
    delete_existing_data = request.data.get('delete_existing_data', True)

    # Validation
    if not group_name or not shared_db_table_name or len(table_ids) < 2:
        return Response({
            'status': 'error',
            'message': 'group_name, shared_db_table_name ve en az 2 table_id gereklidir'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Check if tables exist
    tables = TableMetadata.objects.filter(id__in=table_ids)
    if tables.count() != len(table_ids):
        return Response({
            'status': 'error',
            'message': 'Bazı tablolar bulunamadı'
        }, status=status.HTTP_404_NOT_FOUND)

    # Get database alias from first table (all should use same database)
    database_alias = tables.first().database_alias

    try:
        # 1. Create SharedTableGroup first
        shared_group = SharedTableGroup.objects.create(
            group_name=group_name,
            shared_db_table_name=shared_db_table_name,
            database_alias=database_alias,
            description=request.data.get('description', '')
        )
        logger.info(f"✅ Created shared table group: {group_name}")

        # 2. Create the actual shared database table
        # Use the first table's schema as the master schema
        first_table = tables.first()

        with connections[database_alias].cursor() as cursor:
            # Get the schema of the first table (PostgreSQL compatible)
            cursor.execute(f"""
                SELECT ordinal_position, column_name, data_type, 
                       CASE WHEN is_nullable = 'NO' THEN 1 ELSE 0 END as not_null,
                       column_default,
                       CASE WHEN column_name = 'id' THEN 1 ELSE 0 END as pk
                FROM information_schema.columns 
                WHERE table_schema = 'public' AND table_name = '{first_table.table_name}'
                ORDER BY ordinal_position
            """)
            columns_info = cursor.fetchall()

            if not columns_info:
                raise ValueError(f"Table {first_table.table_name} has no columns")

            # Build CREATE TABLE statement
            column_defs = []
            has_primary_key = False
            for col_info in columns_info:
                col_id, col_name, col_type, not_null, default_val, pk = col_info
                col_def = f"{col_name} {col_type}"

                if pk:
                    # For PostgreSQL, use SERIAL for auto-increment primary key
                    if 'INTEGER' in col_type.upper():
                        col_def = f"{col_name} SERIAL PRIMARY KEY"
                    else:
                        col_def += " PRIMARY KEY"
                    has_primary_key = True
                elif not_null:
                    col_def += " NOT NULL"

                if default_val is not None and default_val != '' and not pk:
                    # Handle special SQL functions like CURRENT_TIMESTAMP
                    if isinstance(default_val, str) and default_val.upper() in ['CURRENT_TIMESTAMP', 'CURRENT_DATE', 'CURRENT_TIME']:
                        col_def += f" DEFAULT {default_val}"
                    elif isinstance(default_val, str):
                        col_def += f" DEFAULT '{default_val}'"
                    else:
                        col_def += f" DEFAULT {default_val}"

                column_defs.append(col_def)

            if not column_defs:
                raise ValueError(f"No column definitions generated for table {first_table.table_name}")

            create_table_sql = f"CREATE TABLE IF NOT EXISTS {shared_db_table_name} ({', '.join(column_defs)})"
            logger.info(f"📝 CREATE TABLE SQL: {create_table_sql}")
            cursor.execute(create_table_sql)
            logger.info(f"✅ Created shared database table: {shared_db_table_name}")

            # 3. Copy data from existing tables to shared table (if not deleting)
            if not delete_existing_data:
                for table in tables:
                    try:
                        # Get column names from the table (PostgreSQL compatible)
                        cursor.execute(f"""
                            SELECT column_name FROM information_schema.columns 
                            WHERE table_schema = 'public' AND table_name = '{table.table_name}'
                            ORDER BY ordinal_position
                        """)
                        src_columns = [col[0] for col in cursor.fetchall()]

                        # Copy data
                        columns_str = ', '.join(src_columns)
                        cursor.execute(f"""
                            INSERT INTO {shared_db_table_name} ({columns_str})
                            SELECT {columns_str} FROM {table.table_name}
                        """)
                        copied_count = cursor.rowcount
                        logger.info(f"📋 Copied {copied_count} records from {table.table_name} to {shared_db_table_name}")
                    except Exception as e:
                        logger.warning(f"⚠️ Could not copy data from {table.table_name}: {e}")

        # 4. Get master column set (from first table, will be enriched with other columns)
        master_columns = list(first_table.columns.all())

        # 5. Update all tables to point to shared group
        # NOTE: We keep table_name unique per table, but shared_table_group points to shared DB table
        for table in tables:
            table.shared_table_group = shared_group
            # DON'T change table_name - it must stay unique!
            # The actual DB table is determined by shared_table_group.shared_db_table_name

            # Apply table-specific configs
            table_id_str = str(table.id)
            config_data = {}

            if table_id_str in table_configs:
                config = table_configs[table_id_str]
                if 'description' in config:
                    table.table_description = config['description']
                if 'sort_column' in config:
                    table.default_sort_column = config['sort_column']
                if 'sort_order' in config:
                    table.default_sort_order = config['sort_order']

                # Store additional config in table_config JSON field
                config_data = {
                    'filter_column': config.get('filter_column'),
                    'filter_value': config.get('filter_value')
                }

            # Extract status filter from column_overrides if _table_filter exists
            if table_id_str in column_overrides and '_table_filter' in column_overrides[table_id_str]:
                filter_data = column_overrides[table_id_str]['_table_filter']
                if 'status_filter_conditions' in filter_data:
                    config_data['status_filter_conditions'] = filter_data['status_filter_conditions']

            # Save config to table_config field
            if config_data:
                import json
                # Serialize to JSON string for SQLite
                table.table_config = json.dumps(config_data)

            table.save()
            logger.info(f"✅ Updated table: {table.display_name} → shared group: {shared_group.group_name}")

        # 6. Create column overrides (skip _table_filter which is handled in table_config)
        for table in tables:
            table_id_str = str(table.id)
            if table_id_str in column_overrides:
                # Get this table's actual columns
                table_columns = {col.column_name: col for col in table.columns.all()}

                for col_name, override_data in column_overrides[table_id_str].items():
                    # Skip _table_filter as it's not a real column
                    if col_name == '_table_filter':
                        continue

                    # Get the actual column from THIS table (not from master_columns)
                    actual_column = table_columns.get(col_name)
                    if not actual_column:
                        logger.warning(f"⚠️ Column {col_name} not found in table {table.display_name}, skipping override")
                        continue

                    ColumnOverride.objects.create(
                        table=table,
                        column=actual_column,
                        is_visible_in_table=override_data.get('is_visible_in_table'),
                        is_visible_in_form=override_data.get('is_visible_in_form'),
                        is_editable=override_data.get('is_editable'),
                        dropdown_locked=override_data.get('dropdown_locked'),
                        status_filter_conditions=override_data.get('status_filter_conditions'),
                        display_name_override=override_data.get('display_name_override')
                    )
                    logger.info(f"✅ Created column override: {table.display_name}.{col_name}")

        return Response({
            'status': 'success',
            'message': 'Ortak tablo başarıyla oluşturuldu',
            'shared_group': SharedTableGroupSerializer(shared_group).data
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        logger.error(f"❌ Error creating shared table: {e}")
        import traceback
        traceback.print_exc()

        return Response({
            'status': 'error',
            'message': f'Ortak tablo oluşturulurken hata oluştu: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([AllowAny])
def browse_folders(request):
    """
    List folders in the given path for browsing
    GET /api/metadata/browse-folders/?path=/home/user
    """
    import os

    path = request.GET.get('path', os.path.expanduser('~'))

    try:
        if not os.path.exists(path):
            return Response({
                'status': 'error',
                'message': 'Yol bulunamadı'
            }, status=status.HTTP_404_NOT_FOUND)

        items = []
        for item in os.listdir(path):
            item_path = os.path.join(path, item)
            if os.path.isdir(item_path):
                items.append({
                    'name': item,
                    'path': item_path,
                    'is_dir': True
                })

        items.sort(key=lambda x: x['name'])

        # Add parent directory option
        parent = os.path.dirname(path)
        if parent != path:
            items.insert(0, {
                'name': '..',
                'path': parent,
                'is_dir': True
            })

        return Response({
            'current_path': path,
            'items': items
        })
    except PermissionError:
        return Response({
            'status': 'error',
            'message': 'Erişim izni yok'
        }, status=status.HTTP_403_FORBIDDEN)


from rest_framework.parsers import MultiPartParser, FormParser

@api_view(['POST'])
@permission_classes([AllowAny])
@parser_classes([MultiPartParser, FormParser])
def upload_pdf(request):
    """
    Upload a PDF file with custom filename generation.

    Request must include:
    - pdf_file: The PDF file
    - field_id: ID of the FieldMetadata with PDF configuration
    - table_name: Name of the table
    - row_id: ID of the record
    - form_values: Dict of form field values (for filename generation)

    Returns the generated filename and status.
    """
    from ozelbutonolustur import system_upload_pdf

    try:
        # Get the uploaded file
        pdf_file = request.FILES.get('pdf_file')
        if not pdf_file:
            return Response({
                'status': 'error',
                'message': '❌ PDF dosyası bulunamadı'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get other parameters
        field_id = request.data.get('field_id')
        table_name = request.data.get('table_name')
        row_id = request.data.get('row_id')

        # Parse form_values if it's a JSON string
        import json
        form_values = request.data.get('form_values', {})
        if isinstance(form_values, str):
            form_values = json.loads(form_values)

        # Get database alias
        db_alias = request.data.get('db_alias', 'default')

        # Prepare request_data for the upload function
        request_data = {
            'pdf_file': pdf_file,
            'field_id': field_id,
            'table_name': table_name,
            'form_values': form_values,
            'user': request.user
        }

        # Call the upload function
        result = system_upload_pdf(row_id, request_data, db_alias)

        # Return response
        if result['status'] == 'success':
            return Response(result, status=status.HTTP_200_OK)
        elif result['status'] == 'warning':
            return Response(result, status=status.HTTP_207_MULTI_STATUS)
        else:
            return Response(result, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:
        return Response({
            'status': 'error',
            'message': f'❌ PDF yükleme hatası: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ColumnOverrideViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing column overrides.
    Allows customizing column behavior for specific tables in shared/parent-child setups.
    """
    queryset = ColumnOverride.objects.all()
    serializer_class = ColumnOverrideSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by table
        table_id = self.request.query_params.get('table')
        if table_id:
            queryset = queryset.filter(table_id=table_id)

        # Filter by column
        column_id = self.request.query_params.get('column')
        if column_id:
            queryset = queryset.filter(column_id=column_id)

        return queryset


# ==================== REPORT MANAGEMENT VIEWS ====================

class ReportMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing user reports.
    Provides CRUD operations and report execution.
    """
    queryset = ReportMetadata.objects.all()
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        """Use list serializer for list action, full serializer otherwise"""
        if self.action == 'list':
            return ReportMetadataListSerializer
        return ReportMetadataSerializer

    def get_queryset(self):
        """Filter reports by user if specified"""
        queryset = super().get_queryset()

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        # Filter by created_by
        user_id = self.request.query_params.get('created_by')
        if user_id:
            queryset = queryset.filter(created_by_id=user_id)

        return queryset

    def perform_create(self, serializer):
        """Set created_by to current user or first superuser"""
        user = self.request.user

        # If user is not authenticated, use first superuser
        if not user or not user.is_authenticated:
            from django.contrib.auth.models import User
            user = User.objects.filter(is_superuser=True).first()

            if not user:
                # Fallback to any user
                user = User.objects.first()

        serializer.save(created_by=user)

    def create(self, request, *args, **kwargs):
        """Override create to handle nested joins and parameters"""
        # Extract nested data
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        joins_data = data.pop('joins', [])
        parameters_data = data.pop('parameters', [])

        # Create report
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        report = serializer.instance

        # Create joins
        for join_data in joins_data:
            join_data['report'] = report.id
            join_serializer = ReportJoinSerializer(data=join_data)
            if join_serializer.is_valid():
                join_serializer.save()

        # Create parameters
        for param_data in parameters_data:
            param_data['report'] = report.id
            param_serializer = ReportParameterSerializer(data=param_data)
            if param_serializer.is_valid():
                param_serializer.save()

        # Return full report data with nested objects
        headers = self.get_success_headers(serializer.data)
        report.refresh_from_db()
        full_serializer = self.get_serializer(report)
        return Response(full_serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    @action(detail=True, methods=['post'])
    def execute(self, request, pk=None):
        """
        Execute a report and return results.
        """
        from datetime import datetime

        report = self.get_object()

        try:
            # Build SQL query
            query_builder = ReportQueryBuilder(report)
            sql_query = query_builder.build_query()

            # Get database alias from base table
            db_alias = report.base_table.database_alias or 'default'

            # Execute query
            with connections[db_alias].cursor() as cursor:
                cursor.execute(sql_query)
                columns = [col[0] for col in cursor.description]
                rows = cursor.fetchall()

            # Convert to list of dicts
            results = [
                dict(zip(columns, row))
                for row in rows
            ]

            # Update execution stats
            report.execution_count += 1
            report.last_executed_at = datetime.now()
            report.save(update_fields=['execution_count', 'last_executed_at'])

            return Response({
                'status': 'success',
                'data': results,
                'columns': columns,
                'row_count': len(results),
                'query': sql_query if request.user.is_superuser else None  # Only show query to superusers
            })

        except Exception as e:
            return Response({
                'status': 'error',
                'message': f'Report execution failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['get'])
    def preview(self, request, pk=None):
        """
        Preview report SQL query without executing.
        Useful for debugging.
        """
        report = self.get_object()

        try:
            # Build SQL query
            query_builder = ReportQueryBuilder(report)
            sql_query = query_builder.build_query()

            return Response({
                'status': 'success',
                'query': sql_query
            })

        except Exception as e:
            return Response({
                'status': 'error',
                'message': f'Query preview failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'])
    def toggle_dashboard(self, request, pk=None):
        """
        Toggle show_on_dashboard status for a report.
        """
        report = self.get_object()

        # Toggle the status
        report.show_on_dashboard = not report.show_on_dashboard
        report.save(update_fields=['show_on_dashboard'])

        return Response({
            'status': 'success',
            'show_on_dashboard': report.show_on_dashboard,
            'message': 'Dashboard\'a eklendi' if report.show_on_dashboard else 'Dashboard\'dan çıkarıldı'
        })


class ReportJoinViewSet(viewsets.ModelViewSet):
    """ViewSet for managing report JOINs"""
    queryset = ReportJoin.objects.all()
    serializer_class = ReportJoinSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        """Filter JOINs by report"""
        queryset = super().get_queryset()

        report_id = self.request.query_params.get('report')
        if report_id:
            queryset = queryset.filter(report_id=report_id)

        return queryset.order_by('order')


class ReportParameterViewSet(viewsets.ModelViewSet):
    """ViewSet for managing report parameters"""
    queryset = ReportParameter.objects.all()
    serializer_class = ReportParameterSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        """Filter parameters by report"""
        queryset = super().get_queryset()

        report_id = self.request.query_params.get('report')
        if report_id:
            queryset = queryset.filter(report_id=report_id)

        return queryset.order_by('order')


# ==================== REPORT QUERY BUILDER ====================

class ReportQueryBuilder:
    """
    Builds SQL queries from report metadata.
    Handles JOINs, column selection, and sorting.
    """

    def __init__(self, report):
        self.report = report

    def build_query(self):
        """Build complete SQL query"""
        select_clause = self._build_select()
        from_clause = self._build_from()
        join_clause = self._build_joins()
        group_by_clause = self._build_group_by()
        order_by_clause = self._build_order_by()

        query = f"{select_clause}\n{from_clause}"
        if join_clause:
            query += f"\n{join_clause}"
        if group_by_clause:
            query += f"\n{group_by_clause}"
        if order_by_clause:
            query += f"\n{order_by_clause}"

        return query

    def _build_select(self):
        """Build SELECT clause"""
        if not self.report.selected_columns:
            return f"SELECT * FROM {self.report.base_table.table_name}"

        column_exprs = []
        group_by_columns_added = set()

        # First, add all group_by columns to SELECT
        for col in self.report.selected_columns:
            if col.get('aggregation') and col.get('group_by_column'):
                group_by_col = col.get('group_by_column')
                if group_by_col not in group_by_columns_added:
                    # Find the display name for this group_by column
                    group_col_info = next((c for c in self.report.selected_columns if c.get('column') == group_by_col), None)
                    if group_col_info:
                        display_name = group_col_info.get('display_name', group_by_col)
                        column_exprs.append(f'{group_by_col} AS "{display_name}"')
                        group_by_columns_added.add(group_by_col)

        # Then add all selected columns
        for col in self.report.selected_columns:
            column_name = col.get('column')
            display_name = col.get('display_name', column_name)
            aggregation = col.get('aggregation')

            # Skip if this column was already added as a group_by column
            if column_name in group_by_columns_added:
                continue

            if aggregation:
                # Apply aggregation (COUNT, SUM, AVG, etc.)
                expr = f'{aggregation.upper()}({column_name}) AS "{display_name}"'
            else:
                expr = f'{column_name} AS "{display_name}"'

            column_exprs.append(expr)

        return "SELECT " + ", ".join(column_exprs)

    def _build_from(self):
        """Build FROM clause"""
        return f"FROM {self.report.base_table.table_name}"

    def _build_joins(self):
        """Build JOIN clauses"""
        joins = []
        for join in self.report.joins.all():
            join_type = join.join_type.upper()
            join_table = join.join_table.table_name
            condition = f"{self.report.base_table.table_name}.{join.base_column} = {join_table}.{join.join_column}"
            joins.append(f"{join_type} JOIN {join_table} ON {condition}")

        return "\n".join(joins) if joins else ""

    def _build_group_by(self):
        """Build GROUP BY clause based on group_by_column in aggregated columns"""
        group_by_columns = set()

        # Collect all group_by columns from aggregated columns
        for col in self.report.selected_columns:
            if col.get('aggregation') and col.get('group_by_column'):
                group_by_columns.add(col.get('group_by_column'))

        if group_by_columns:
            return "GROUP BY " + ", ".join(sorted(group_by_columns))

        return ""

    def _build_order_by(self):
        """Build ORDER BY clause - uses first selected column if x_axis is set"""
        # Use x_axis_column for ordering if available, otherwise first selected column
        order_column = self.report.x_axis_column

        if not order_column and self.report.selected_columns:
            # Fallback to first selected column
            order_column = self.report.selected_columns[0].get('column')

        if order_column:
            direction = self.report.order_direction.upper()
            return f"ORDER BY {order_column} {direction}"

        return ""


class SMTPSettingsViewSet(viewsets.ViewSet):
    """
    ViewSet for SMTP Settings (Singleton)
    Only supports retrieve and update operations
    """
    permission_classes = [AllowAny]

    def list(self, request):
        """Get SMTP settings"""
        from .models import SMTPSettings
        from .serializers import SMTPSettingsSerializer
        
        settings = SMTPSettings.load()
        serializer = SMTPSettingsSerializer(settings)
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get SMTP settings (pk is ignored, always returns singleton)"""
        from .models import SMTPSettings
        from .serializers import SMTPSettingsSerializer
        
        settings = SMTPSettings.load()
        serializer = SMTPSettingsSerializer(settings)
        return Response(serializer.data)

    def update(self, request, pk=None):
        """Update SMTP settings"""
        from .models import SMTPSettings
        from .serializers import SMTPSettingsSerializer

        settings = SMTPSettings.load()

        # Don't update password if it's empty (user didn't change it)
        data = request.data.copy()
        if 'smtp_password' in data and not data['smtp_password']:
            del data['smtp_password']

        serializer = SMTPSettingsSerializer(settings, data=data, partial=True)

        if serializer.is_valid():
            serializer.save()
            return Response({
                'status': 'success',
                'message': 'SMTP ayarları güncellendi',
                'data': serializer.data
            })

        return Response({
            'status': 'error',
            'errors': serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def test_connection(self, request):
        """Test SMTP connection"""
        from .models import SMTPSettings
        import smtplib
        from email.mime.text import MIMEText

        settings = SMTPSettings.load()

        try:
            # Clean and encode values to handle non-ASCII characters
            smtp_host = settings.smtp_host.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_username = settings.smtp_username.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_password = settings.smtp_password.strip().encode('ascii', 'ignore').decode('ascii')

            # Create SMTP connection
            if settings.use_ssl:
                server = smtplib.SMTP_SSL(smtp_host, settings.smtp_port, timeout=10)
            else:
                server = smtplib.SMTP(smtp_host, settings.smtp_port, timeout=10)
                if settings.use_tls:
                    server.starttls()

            # Login
            server.login(smtp_username, smtp_password)
            server.quit()

            return Response({
                'status': 'success',
                'message': 'SMTP bağlantısı başarılı!'
            })

        except Exception as e:
            return Response({
                'status': 'error',
                'message': f'SMTP bağlantı hatası: {str(e)}'
            }, status=status.HTTP_400_BAD_REQUEST)


class EmailTemplateViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Email Templates
    CRUD operations for managing email templates with scheduling
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import EmailTemplate
        return EmailTemplate.objects.all()

    def list(self, request):
        """List all email templates"""
        from .serializers import EmailTemplateSerializer
        templates = self.get_queryset()
        serializer = EmailTemplateSerializer(templates, many=True)
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get specific email template"""
        from .serializers import EmailTemplateSerializer
        from .models import EmailTemplate
        try:
            template = EmailTemplate.objects.get(pk=pk)
            serializer = EmailTemplateSerializer(template)
            return Response(serializer.data)
        except EmailTemplate.DoesNotExist:
            return Response({'error': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)

    def create(self, request):
        """Create new email template"""
        from .serializers import EmailTemplateSerializer
        serializer = EmailTemplateSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def update(self, request, pk=None):
        """Update email template"""
        from .serializers import EmailTemplateSerializer
        from .models import EmailTemplate
        try:
            template = EmailTemplate.objects.get(pk=pk)
            serializer = EmailTemplateSerializer(template, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except EmailTemplate.DoesNotExist:
            return Response({'error': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)

    def destroy(self, request, pk=None):
        """Delete email template"""
        from .models import EmailTemplate
        try:
            template = EmailTemplate.objects.get(pk=pk)
            template.delete()
            return Response({'message': 'Template deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        except EmailTemplate.DoesNotExist:
            return Response({'error': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=False, methods=['post'])
    def send_email(self, request):
        """Send email immediately (one-time send)"""
        from .models import SMTPSettings, EmailTemplate, EmailLog
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart
        import smtplib
        from django.utils import timezone

        # Get data from request
        recipients = request.data.get('recipients', [])
        cc_recipients = request.data.get('cc_recipients', [])
        subject = request.data.get('subject', '')
        body = request.data.get('body', '')
        template_id = request.data.get('template_id', None)

        # Validate
        if not recipients or not subject or not body:
            return Response({
                'status': 'error',
                'message': 'Alıcı, konu ve içerik alanları zorunludur'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get SMTP settings
        smtp_settings = SMTPSettings.load()
        if not smtp_settings.is_active:
            return Response({
                'status': 'error',
                'message': 'SMTP ayarları aktif değil'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create email log
        email_log = EmailLog.objects.create(
            template_id=template_id,
            recipients=recipients,
            cc_recipients=cc_recipients,
            subject=subject,
            body=body,
            status='pending'
        )

        try:
            # Clean SMTP credentials
            smtp_host = smtp_settings.smtp_host.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_username = smtp_settings.smtp_username.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_password = smtp_settings.smtp_password.strip().encode('ascii', 'ignore').decode('ascii')

            # Create message
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = f"{smtp_settings.from_name} <{smtp_settings.from_email}>" if smtp_settings.from_name else smtp_settings.from_email
            msg['To'] = ', '.join(recipients)
            if cc_recipients:
                msg['Cc'] = ', '.join(cc_recipients)

            # Add important headers to prevent spam
            from email.utils import formatdate, make_msgid
            msg['Date'] = formatdate(localtime=True)
            msg['Message-ID'] = make_msgid(domain=smtp_settings.from_email.split('@')[1])
            msg['Reply-To'] = smtp_settings.from_email
            msg['X-Mailer'] = 'MegaYapi Email System'
            msg['X-Priority'] = '3'  # Normal priority
            msg['Importance'] = 'Normal'

            # Create plain text version (strip HTML tags)
            import re
            text_body = re.sub('<[^<]+?>', '', body)  # Remove HTML tags
            text_body = re.sub(r'\s+', ' ', text_body).strip()  # Clean whitespace

            # Attach both plain text and HTML versions
            text_part = MIMEText(text_body, 'plain', 'utf-8')
            html_part = MIMEText(body, 'html', 'utf-8')
            msg.attach(text_part)  # Plain text first
            msg.attach(html_part)  # HTML second (preferred)

            # Connect to SMTP server
            if smtp_settings.use_ssl:
                server = smtplib.SMTP_SSL(smtp_host, smtp_settings.smtp_port, timeout=30)
            else:
                server = smtplib.SMTP(smtp_host, smtp_settings.smtp_port, timeout=30)
                if smtp_settings.use_tls:
                    server.starttls()

            # Login and send
            server.login(smtp_username, smtp_password)
            all_recipients = recipients + cc_recipients
            server.sendmail(smtp_settings.from_email, all_recipients, msg.as_string())
            server.quit()

            # Update log status
            email_log.status = 'success'
            email_log.save()

            return Response({
                'status': 'success',
                'message': f'E-posta başarıyla gönderildi! ({len(recipients)} alıcı)',
                'log_id': email_log.id
            })

        except Exception as e:
            # Update log with error
            email_log.status = 'failed'
            email_log.error_message = str(e)
            email_log.save()

            return Response({
                'status': 'error',
                'message': f'E-posta gönderimi başarısız: {str(e)}'
            }, status=status.HTTP_400_BAD_REQUEST)


class EmailLogViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Email Logs
    View and delete email history
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import EmailLog
        return EmailLog.objects.all().order_by('-sent_at')

    def list(self, request):
        """List all email logs"""
        from .serializers import EmailLogSerializer
        logs = self.get_queryset()
        serializer = EmailLogSerializer(logs, many=True)
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get specific email log"""
        from .serializers import EmailLogSerializer
        from .models import EmailLog
        try:
            log = EmailLog.objects.get(pk=pk)
            serializer = EmailLogSerializer(log)
            return Response(serializer.data)
        except EmailLog.DoesNotExist:
            return Response({'error': 'Log not found'}, status=status.HTTP_404_NOT_FOUND)

    def destroy(self, request, pk=None):
        """Delete email log"""
        from .models import EmailLog
        try:
            log = EmailLog.objects.get(pk=pk)
            log.delete()
            return Response({'message': 'Log deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        except EmailLog.DoesNotExist:
            return Response({'error': 'Log not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=False, methods=['post'])
    def clear_all(self, request):
        """Delete all email logs"""
        from .models import EmailLog
        count = EmailLog.objects.all().count()
        EmailLog.objects.all().delete()
        return Response({
            'message': f'{count} log silindi',
            'count': count
        })


class IntegrationConfigViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Integration Configurations
    CRUD operations for webhook integrations
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import IntegrationConfig
        return IntegrationConfig.objects.all().order_by('-created_at')

    def list(self, request):
        """List all integration configs"""
        from .serializers import IntegrationConfigSerializer
        integrations = self.get_queryset()
        serializer = IntegrationConfigSerializer(integrations, many=True, context={'request': request})
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get specific integration config with rules"""
        from .serializers import IntegrationConfigSerializer
        from .models import IntegrationConfig
        try:
            integration = IntegrationConfig.objects.get(pk=pk)
            serializer = IntegrationConfigSerializer(integration, context={'request': request})
            return Response(serializer.data)
        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)

    def create(self, request):
        """Create new integration config"""
        from .serializers import IntegrationConfigSerializer
        serializer = IntegrationConfigSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def update(self, request, pk=None, **kwargs):
        """Update integration config"""
        from .serializers import IntegrationConfigSerializer
        from .models import IntegrationConfig

        # Support both partial and full updates
        partial = kwargs.pop('partial', True)

        try:
            integration = IntegrationConfig.objects.get(pk=pk)
            serializer = IntegrationConfigSerializer(integration, data=request.data, partial=partial, context={'request': request})
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)

    def destroy(self, request, pk=None):
        """Delete integration config"""
        from .models import IntegrationConfig
        try:
            integration = IntegrationConfig.objects.get(pk=pk)
            integration.delete()
            return Response({'message': 'Integration deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['post'])
    def test(self, request, pk=None):
        """Test integration with sample payload"""
        from .models import IntegrationConfig
        from .integration_engine import IntegrationEngine
        import time

        try:
            integration = IntegrationConfig.objects.get(pk=pk)
            payload = request.data.get('payload', {})

            # Process with engine
            engine = IntegrationEngine(integration)
            start_time = time.time()
            result = engine.process_webhook(payload)
            processing_time = int((time.time() - start_time) * 1000)

            result['processing_time_ms'] = processing_time
            return Response(result)

        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def source_fields(self, request, pk=None):
        """
        Get available source fields (JSON keys from field_mapping)
        for use in rule creation dropdowns
        """
        from .models import IntegrationConfig
        try:
            integration = IntegrationConfig.objects.get(pk=pk)

            # Get JSON keys from field_mapping
            source_fields = list(integration.field_mapping.keys()) if integration.field_mapping else []

            return Response({
                'fields': source_fields
            })
        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['get'])
    def target_fields(self, request, pk=None):
        """
        Get available target fields (database columns from target_table)
        for use in rule creation dropdowns
        """
        from .models import IntegrationConfig, TableMetadata, ColumnMetadata
        from django.db import connections

        try:
            integration = IntegrationConfig.objects.get(pk=pk)

            # Try to get columns from TableMetadata first
            try:
                table = TableMetadata.objects.get(table_name=integration.target_table)
                columns = ColumnMetadata.objects.filter(table=table).values_list('column_name', flat=True)
                target_fields = list(columns)
            except TableMetadata.DoesNotExist:
                # Fallback: Get columns directly from database using raw SQL
                with connections['default'].cursor() as cursor:
                    cursor.execute(f"PRAGMA table_info({integration.target_table})")
                    columns_info = cursor.fetchall()
                    # PRAGMA table_info returns: (cid, name, type, notnull, dflt_value, pk)
                    target_fields = [col[1] for col in columns_info]

            return Response({
                'fields': target_fields
            })
        except IntegrationConfig.DoesNotExist:
            return Response({'error': 'Integration not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


class IntegrationRuleViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Integration Rules
    CRUD operations for matching and update rules
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import IntegrationRule
        integration_id = self.request.query_params.get('integration_id')
        queryset = IntegrationRule.objects.all()
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)
        return queryset.order_by('order', 'group_id')

    def list(self, request):
        """List all integration rules"""
        from .serializers import IntegrationRuleSerializer
        rules = self.get_queryset()
        serializer = IntegrationRuleSerializer(rules, many=True)
        return Response(serializer.data)

    def create(self, request):
        """Create new integration rule"""
        from .serializers import IntegrationRuleSerializer
        serializer = IntegrationRuleSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def update(self, request, pk=None):
        """Update integration rule"""
        from .serializers import IntegrationRuleSerializer
        from .models import IntegrationRule
        try:
            rule = IntegrationRule.objects.get(pk=pk)
            serializer = IntegrationRuleSerializer(rule, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except IntegrationRule.DoesNotExist:
            return Response({'error': 'Rule not found'}, status=status.HTTP_404_NOT_FOUND)

    def destroy(self, request, pk=None):
        """Delete integration rule"""
        from .models import IntegrationRule
        try:
            rule = IntegrationRule.objects.get(pk=pk)
            rule.delete()
            return Response({'message': 'Rule deleted successfully'}, status=status.HTTP_204_NO_CONTENT)
        except IntegrationRule.DoesNotExist:
            return Response({'error': 'Rule not found'}, status=status.HTTP_404_NOT_FOUND)


class IntegrationLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for Integration Logs
    Read-only view of webhook processing logs
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import IntegrationLog
        integration_id = self.request.query_params.get('integration_id')
        queryset = IntegrationLog.objects.all()
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)
        return queryset.order_by('-created_at')

    def list(self, request):
        """List all integration logs"""
        from .serializers import IntegrationLogSerializer
        logs = self.get_queryset()[:100]  # Limit to last 100
        serializer = IntegrationLogSerializer(logs, many=True)
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get specific integration log"""
        from .serializers import IntegrationLogSerializer
        from .models import IntegrationLog
        try:
            log = IntegrationLog.objects.get(pk=pk)
            serializer = IntegrationLogSerializer(log)
            return Response(serializer.data)
        except IntegrationLog.DoesNotExist:
            return Response({'error': 'Log not found'}, status=status.HTTP_404_NOT_FOUND)


class IntegrationQueueViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Integration Queue
    Manages pending/failed integration records that need manual review or retry
    """
    permission_classes = [AllowAny]
    serializer_class = None  # Will be imported when needed

    def get_queryset(self):
        from .models import IntegrationQueue
        queryset = IntegrationQueue.objects.all()

        # Filter by integration
        integration_id = self.request.query_params.get('integration_id')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by status
        status_filter = self.request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)

        # Filter by target table
        target_table = self.request.query_params.get('target_table')
        if target_table:
            queryset = queryset.filter(target_table=target_table)

        return queryset.order_by('-created_at')

    def list(self, request):
        """List all queue items with summary statistics"""
        from .serializers import IntegrationQueueSerializer
        from .models import IntegrationQueue
        from django.db.models import Count

        queryset = self.get_queryset()

        # Get statistics
        stats = IntegrationQueue.objects.values('status').annotate(count=Count('id'))
        stats_dict = {s['status']: s['count'] for s in stats}

        # Paginate results
        page_size = int(request.query_params.get('page_size', 50))
        page = int(request.query_params.get('page', 1))
        start = (page - 1) * page_size
        end = start + page_size

        items = queryset[start:end]
        serializer = IntegrationQueueSerializer(items, many=True)

        return Response({
            'items': serializer.data,
            'total': queryset.count(),
            'page': page,
            'page_size': page_size,
            'statistics': {
                'pending': stats_dict.get('pending', 0),
                'no_match': stats_dict.get('no_match', 0),
                'multiple_matches': stats_dict.get('multiple_matches', 0),
                'failed': stats_dict.get('failed', 0),
                'resolved': stats_dict.get('resolved', 0),
                'total': sum(stats_dict.values())
            }
        })

    def retrieve(self, request, pk=None):
        """Get specific queue item with full details"""
        from .serializers import IntegrationQueueSerializer
        from .models import IntegrationQueue
        try:
            item = IntegrationQueue.objects.get(pk=pk)
            serializer = IntegrationQueueSerializer(item)
            return Response(serializer.data)
        except IntegrationQueue.DoesNotExist:
            return Response({'error': 'Queue item not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['post'])
    def retry(self, request, pk=None):
        """Retry processing a queue item"""
        from .models import IntegrationQueue
        from .integration_engine import IntegrationEngine

        try:
            item = IntegrationQueue.objects.get(pk=pk)

            # Check if can retry
            if item.retry_count >= item.max_retries:
                return Response({
                    'error': 'Max retries exceeded',
                    'retry_count': item.retry_count,
                    'max_retries': item.max_retries
                }, status=status.HTTP_400_BAD_REQUEST)

            # Update status
            item.status = 'retrying'
            item.retry_count += 1
            item.save()

            # Process again
            engine = IntegrationEngine(item.integration)
            result = engine.process(item.payload)

            if result.get('status') == 'success':
                item.status = 'resolved'
                item.resolved_at = timezone.now()
                item.resolution_notes = f'Successfully processed on retry #{item.retry_count}'
                item.save()
                return Response({
                    'status': 'success',
                    'message': 'Queue item processed successfully',
                    'result': result
                })
            else:
                item.status = 'failed' if item.retry_count >= item.max_retries else 'pending'
                item.failure_reason = result.get('error_message', 'Unknown error')
                item.save()
                return Response({
                    'status': 'failed',
                    'message': 'Retry failed',
                    'result': result
                })

        except IntegrationQueue.DoesNotExist:
            return Response({'error': 'Queue item not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        """Manually resolve a queue item"""
        from .models import IntegrationQueue
        from django.utils import timezone

        try:
            item = IntegrationQueue.objects.get(pk=pk)
            item.status = 'resolved'
            item.resolved_at = timezone.now()
            item.resolved_by = request.data.get('resolved_by', 'manual')
            item.resolution_notes = request.data.get('notes', 'Manually resolved')
            item.save()

            return Response({
                'status': 'success',
                'message': 'Queue item resolved'
            })
        except IntegrationQueue.DoesNotExist:
            return Response({'error': 'Queue item not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=False, methods=['post'])
    def bulk_resolve(self, request):
        """Bulk resolve multiple queue items"""
        from .models import IntegrationQueue
        from django.utils import timezone

        ids = request.data.get('ids', [])
        notes = request.data.get('notes', 'Bulk resolved')

        updated = IntegrationQueue.objects.filter(id__in=ids).update(
            status='resolved',
            resolved_at=timezone.now(),
            resolved_by='bulk_action',
            resolution_notes=notes
        )

        return Response({
            'status': 'success',
            'resolved_count': updated
        })

    @action(detail=False, methods=['delete'])
    def clear_resolved(self, request):
        """Delete all resolved queue items"""
        from .models import IntegrationQueue

        deleted, _ = IntegrationQueue.objects.filter(status='resolved').delete()

        return Response({
            'status': 'success',
            'deleted_count': deleted
        })


@api_view(['POST'])
@permission_classes([AllowAny])
def webhook_receiver(request, token):
    """
    Main webhook endpoint - receives and processes JSON data
    URL: POST /api/metadata/integrations/webhook/{token}/
    """
    from .models import IntegrationConfig, IntegrationLog
    from .integration_engine import IntegrationEngine
    from django.utils import timezone
    import time

    start_time = time.time()

    try:
        # Find integration by token
        integration = IntegrationConfig.objects.get(webhook_token=token, is_active=True)

        # Get payload
        payload = request.data

        # Get request metadata
        source_ip = request.META.get('REMOTE_ADDR')
        user_agent = request.META.get('HTTP_USER_AGENT', '')

        # Process with engine
        engine = IntegrationEngine(integration)
        result = engine.process_webhook(payload)

        # Process triggers - CRITICAL: Trigger engine must be called!
        from .trigger_engine import TriggerEngine
        trigger_engine = TriggerEngine()
        trigger_result = trigger_engine.process_integration_webhook(integration.id, payload)

        logger.info(f"Trigger processing completed: {trigger_result}")

        # Calculate processing time
        processing_time = int((time.time() - start_time) * 1000)

        # Create log
        log = IntegrationLog.objects.create(
            integration=integration,
            payload=payload,
            status=result['status'],
            matched_records=result['matched_records'],
            updated_records=result['updated_records'],
            match_score=result['match_score'],
            error_message=result.get('error_message', ''),
            processing_time_ms=processing_time,
            source_ip=source_ip,
            user_agent=user_agent
        )

        # Update integration statistics
        integration.total_calls += 1
        if result['status'] == 'success':
            integration.successful_calls += 1
        else:
            integration.failed_calls += 1
        integration.last_call_at = timezone.now()
        integration.save(update_fields=['total_calls', 'successful_calls', 'failed_calls', 'last_call_at'])

        # Return response
        return Response({
            'status': result['status'],
            'message': 'Webhook processed successfully',
            'log_id': log.id,
            'matched_records': result['matched_records'],
            'updated_records': result['updated_records'],
            'match_score': result['match_score'],
            'processing_time_ms': processing_time
        }, status=status.HTTP_200_OK if result['status'] == 'success' else status.HTTP_400_BAD_REQUEST)

    except IntegrationConfig.DoesNotExist:
        return Response({
            'status': 'error',
            'message': 'Invalid webhook token or integration is not active'
        }, status=status.HTTP_404_NOT_FOUND)

    except Exception as e:
        # Log the error
        try:
            if 'integration' in locals():
                IntegrationLog.objects.create(
                    integration=integration,
                    payload=request.data,
                    status='failed',
                    error_message=str(e),
                    processing_time_ms=int((time.time() - start_time) * 1000),
                    source_ip=request.META.get('REMOTE_ADDR'),
                    user_agent=request.META.get('HTTP_USER_AGENT', '')
                )
        except:
            pass

        return Response({
            'status': 'error',
            'message': f'Webhook processing failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class DialogRecordMatchViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Dialog Record Matching
    Manages matches between source and target records with scoring
    """
    queryset = DialogRecordMatch.objects.all()
    serializer_class = DialogRecordMatchSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """Filter matches based on query parameters"""
        queryset = super().get_queryset()

        # Filter by dialog
        dialog_id = self.request.query_params.get('dialog')
        if dialog_id:
            queryset = queryset.filter(dialog_id=dialog_id)

        # Filter by status
        status_filter = self.request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)

        # Filter by score range
        min_score = self.request.query_params.get('min_score')
        if min_score:
            queryset = queryset.filter(match_score__gte=Decimal(min_score))

        max_score = self.request.query_params.get('max_score')
        if max_score:
            queryset = queryset.filter(match_score__lte=Decimal(max_score))

        # Filter by date range
        start_date = self.request.query_params.get('start_date')
        if start_date:
            queryset = queryset.filter(matched_at__gte=start_date)

        end_date = self.request.query_params.get('end_date')
        if end_date:
            queryset = queryset.filter(matched_at__lte=end_date)

        # Search by IDs or values
        search = self.request.query_params.get('search')
        if search:
            queryset = queryset.filter(
                Q(source_record_id=search) |
                Q(target_record_id=search) |
                Q(id=search)
            )

        # Show only conflicts (multiple matches for same source)
        conflicts_only = self.request.query_params.get('conflicts_only')
        if conflicts_only == 'true':
            # Get source records that have multiple matches
            from django.db.models import Count
            conflicting_sources = DialogRecordMatch.objects.filter(
                is_valid=True
            ).values(
                'dialog', 'source_record_id'
            ).annotate(
                match_count=Count('id')
            ).filter(
                match_count__gt=1
            )

            # Filter to only show records from conflicting sources
            conflict_filters = Q()
            for item in conflicting_sources:
                conflict_filters |= Q(
                    dialog_id=item['dialog'],
                    source_record_id=item['source_record_id']
                )

            if conflict_filters:
                queryset = queryset.filter(conflict_filters)
            else:
                queryset = queryset.none()

        # Only show valid matches by default
        queryset = queryset.filter(is_valid=True)

        return queryset.order_by('-matched_at')

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get matching statistics"""
        # Get base queryset with filters
        queryset = self.get_queryset()

        # Calculate stats
        total = queryset.count()
        matched = queryset.filter(status='matched').count()
        pending = queryset.filter(status='pending').count()
        failed = queryset.filter(status='failed').count()
        manual = queryset.filter(status='manual').count()

        # Average score
        avg_score = queryset.aggregate(avg=Avg('match_score'))['avg'] or 0

        # Low score count (< 70%)
        low_score_count = queryset.filter(match_score__lt=70).count()

        # Conflict count (multiple matches for same source)
        conflicting_sources = queryset.values(
            'dialog', 'source_record_id'
        ).annotate(
            match_count=Count('id')
        ).filter(
            match_count__gt=1
        ).count()

        return Response({
            'total': total,
            'matched': matched,
            'pending': pending,
            'failed': failed,
            'manual': manual,
            'average_score': float(avg_score),
            'low_score_count': low_score_count,
            'conflict_count': conflicting_sources,
        })

    @action(detail=False, methods=['post'])
    def refresh_all(self, request):
        """Refresh all matches for all dialogs"""
        from .dialog_matching_engine import DialogMatchingEngine

        # Get all dialogs with matching rules
        dialogs = DialogMetadata.objects.filter(matching_rules__isnull=False)

        total_refreshed = 0
        errors = []

        for dialog in dialogs:
            try:
                engine = DialogMatchingEngine(dialog)
                rules = dialog.matching_rules or {}
                source_table = rules.get('source_table')

                if not source_table:
                    continue

                # Get all source records
                with connections['default'].cursor() as cursor:
                    cursor.execute(f"SELECT id FROM {source_table}")
                    source_ids = [row[0] for row in cursor.fetchall()]

                # Refresh matches for each source record
                for source_id in source_ids:
                    try:
                        engine.match_record_full(source_id, force_refresh=True)
                        total_refreshed += 1
                    except Exception as e:
                        errors.append(f"Error matching {source_table}#{source_id}: {str(e)}")

            except Exception as e:
                errors.append(f"Error processing dialog {dialog.title}: {str(e)}")

        return Response({
            'status': 'success',
            'total_refreshed': total_refreshed,
            'errors': errors[:10],  # Return first 10 errors
            'total_errors': len(errors),
        })

    @action(detail=False, methods=['post'])
    def create_manual(self, request):
        """Create a manual match between two records"""
        from .dialog_matching_engine import DialogMatchingEngine

        dialog_id = request.data.get('dialog')
        source_record_id = request.data.get('source_record_id')
        target_record_id = request.data.get('target_record_id')

        if not all([dialog_id, source_record_id, target_record_id]):
            return Response({
                'error': 'dialog, source_record_id, and target_record_id are required'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            dialog = DialogMetadata.objects.get(id=dialog_id)
            engine = DialogMatchingEngine(dialog)

            match = engine.create_manual_match(
                source_record_id=int(source_record_id),
                target_record_id=int(target_record_id)
            )

            return Response({
                'status': 'success',
                'match': match
            })

        except DialogMetadata.DoesNotExist:
            return Response({
                'error': 'Dialog not found'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)


# ============================================================================
# TABLE MATCHING VIEWSETS
# API endpoints for table-to-table record matching
# ============================================================================

class TableMatchingConfigViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing table matching configurations

    Endpoints:
    - GET /api/metadata/table-matchings/ - List all configs
    - POST /api/metadata/table-matchings/ - Create new config
    - GET /api/metadata/table-matchings/{id}/ - Get config details
    - PUT/PATCH /api/metadata/table-matchings/{id}/ - Update config
    - DELETE /api/metadata/table-matchings/{id}/ - Delete config
    - POST /api/metadata/table-matchings/{id}/match_target_record/ - Match specific record
    - POST /api/metadata/table-matchings/{id}/match_pending/ - Match pending records
    - GET /api/metadata/table-matchings/{id}/queue_stats/ - Get queue statistics
    - POST /api/metadata/table-matchings/{id}/clear_queue/ - Clear queue
    """
    queryset = TableMatchingConfig.objects.all()
    permission_classes = [AllowAny]  # Change to IsAuthenticated in production

    def get_serializer_class(self):
        if self.action == 'list':
            return TableMatchingConfigListSerializer
        return TableMatchingConfigSerializer

    @action(detail=True, methods=['post'])
    def match_target_record(self, request, pk=None):
        """
        Match a specific target record against all source tables

        Body:
        {
            "target_record_id": 123,
            "triggered_by": "manual"  # optional: 'manual', 'new_record', 'periodic', 'page_refresh'
        }
        """
        from .table_matching_engine import TableMatchingEngine

        config = self.get_object()
        target_record_id = request.data.get('target_record_id')
        triggered_by = request.data.get('triggered_by', 'manual')

        if not target_record_id:
            return Response({
                'error': 'target_record_id is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            engine = TableMatchingEngine(config)
            result = engine.match_target_record(
                target_record_id=int(target_record_id),
                triggered_by=triggered_by
            )

            return Response(result)

        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def match_pending(self, request, pk=None):
        """
        Match all pending (NULL) records in target table

        Body:
        {
            "limit": 100  # optional, default 100
        }
        """
        from .table_matching_engine import TableMatchingEngine

        config = self.get_object()
        limit = request.data.get('limit', 100)

        try:
            engine = TableMatchingEngine(config)
            result = engine.match_pending_records(limit=int(limit))

            return Response(result)

        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def queue_stats(self, request, pk=None):
        """
        Get queue statistics for this configuration
        Returns count of pending records per source table
        """
        config = self.get_object()

        try:
            target_table_name = config.target_table.table_name
            db_alias = config.target_table.database_alias

            stats = {
                'total_pending': 0,
                'by_source_table': {}
            }

            with connections[db_alias].cursor() as cursor:
                for source_table in config.source_tables.all():
                    column_name = f"{source_table.table_name}_id"

                    # Count NULL records for this source table
                    cursor.execute(
                        f"SELECT COUNT(*) FROM {target_table_name} WHERE {column_name} IS NULL"
                    )
                    count = cursor.fetchone()[0]

                    stats['by_source_table'][source_table.table_name] = {
                        'count': count,
                        'column': column_name
                    }
                    stats['total_pending'] += count

            # Update config queued_records count
            config.queued_records = stats['total_pending']
            config.save(update_fields=['queued_records'])

            return Response(stats)

        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def queue_list(self, request, pk=None):
        """
        Get list of pending (queued) records for this configuration.
        Returns records from target table where source_table_id is NULL.
        """
        config = self.get_object()

        try:
            target_table_name = config.target_table.table_name
            db_alias = config.target_table.database_alias
            
            # Optional filter by source table
            source_table_filter = request.query_params.get('source_table', None)
            
            # Pagination
            page = int(request.query_params.get('page', 1))
            page_size = int(request.query_params.get('page_size', 50))
            offset = (page - 1) * page_size
            
            results = []
            total_count = 0
            
            with connections[db_alias].cursor() as cursor:
                # Get all columns of target table
                # Handle both PostgreSQL (information_schema) and SQLite (PRAGMA)
                db_engine = connections[db_alias].settings_dict['ENGINE']

                if 'sqlite' in db_engine:
                    # SQLite: use PRAGMA
                    cursor.execute(f"PRAGMA table_info({target_table_name})")
                    all_columns = [row[1] for row in cursor.fetchall()]  # row[1] is column name
                else:
                    # PostgreSQL: use information_schema
                    cursor.execute(f"""
                        SELECT column_name FROM information_schema.columns
                        WHERE table_name = %s
                        ORDER BY ordinal_position
                    """, [target_table_name])
                    all_columns = [row[0] for row in cursor.fetchall()]
                
                # Limit displayed columns to first 6 for preview
                display_columns = all_columns[:8] if len(all_columns) > 8 else all_columns
                
                for source_table in config.source_tables.all():
                    if source_table_filter and source_table.table_name != source_table_filter:
                        continue
                        
                    column_name = f"{source_table.table_name}_id"
                    
                    # Skip if column doesn't exist
                    if column_name not in all_columns:
                        continue
                    
                    # Count total
                    cursor.execute(
                        f"SELECT COUNT(*) FROM {target_table_name} WHERE {column_name} IS NULL"
                    )
                    source_count = cursor.fetchone()[0]
                    total_count += source_count
                    
                    # Fetch records
                    columns_str = ", ".join(display_columns)
                    cursor.execute(
                        f"SELECT {columns_str} FROM {target_table_name} WHERE {column_name} IS NULL ORDER BY id DESC LIMIT %s OFFSET %s",
                        [page_size, offset]
                    )
                    rows = cursor.fetchall()
                    
                    for row in rows:
                        record = dict(zip(display_columns, row))
                        record['_source_table'] = source_table.table_name
                        record['_source_column'] = column_name
                        results.append(record)

            return Response({
                'results': results,
                'total_count': total_count,
                'page': page,
                'page_size': page_size,
                'columns': display_columns,
                'config_id': config.id,
                'config_name': config.name,
                'target_table': target_table_name
            })

        except Exception as e:
            import traceback
            return Response({
                'error': str(e),
                'traceback': traceback.format_exc()
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def clear_queue(self, request, pk=None):
        """
        Clear queue (set NULL records to 0 or delete them)

        Body:
        {
            "action": "set_zero" | "delete"  # default: set_zero
        }
        """
        config = self.get_object()
        action_type = request.data.get('action', 'set_zero')

        try:
            target_table_name = config.target_table.table_name
            db_alias = config.target_table.database_alias

            cleared_count = 0

            with connections[db_alias].cursor() as cursor:
                for source_table in config.source_tables.all():
                    column_name = f"{source_table.table_name}_id"

                    if action_type == 'delete':
                        # Delete records with NULL
                        cursor.execute(
                            f"DELETE FROM {target_table_name} WHERE {column_name} IS NULL"
                        )
                    else:  # set_zero
                        # Set NULL to 0
                        cursor.execute(
                            f"UPDATE {target_table_name} SET {column_name} = 0 WHERE {column_name} IS NULL"
                        )

                    cleared_count += cursor.rowcount

            return Response({
                'status': 'success',
                'action': action_type,
                'cleared_count': cleared_count
            })

        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)


class TableMatchingRuleViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing table matching rules

    Endpoints:
    - GET /api/metadata/table-matching-rules/ - List all rules
    - POST /api/metadata/table-matching-rules/ - Create new rule
    - GET /api/metadata/table-matching-rules/{id}/ - Get rule details
    - PUT/PATCH /api/metadata/table-matching-rules/{id}/ - Update rule
    - DELETE /api/metadata/table-matching-rules/{id}/ - Delete rule
    """
    queryset = TableMatchingRule.objects.all()
    serializer_class = TableMatchingRuleSerializer
    permission_classes = [AllowAny]  # Change to IsAuthenticated in production

    def get_queryset(self):
        """Filter by config if provided"""
        queryset = TableMatchingRule.objects.all()

        config_id = self.request.query_params.get('config')
        if config_id:
            queryset = queryset.filter(config_id=config_id)

        source_table_id = self.request.query_params.get('source_table')
        if source_table_id:
            queryset = queryset.filter(source_table_id=source_table_id)

        return queryset.order_by('order', 'group_id')


class TableMatchingLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing table matching logs (read-only)

    Endpoints:
    - GET /api/metadata/table-matching-logs/ - List all logs
    - GET /api/metadata/table-matching-logs/{id}/ - Get log details
    - GET /api/metadata/table-matching-logs/statistics/ - Get matching statistics
    """
    queryset = TableMatchingLog.objects.all()
    serializer_class = TableMatchingLogSerializer
    permission_classes = [AllowAny]  # Change to IsAuthenticated in production

    def get_queryset(self):
        """Filter logs by various parameters"""
        queryset = TableMatchingLog.objects.all()

        # Filter by config
        config_id = self.request.query_params.get('config')
        if config_id:
            queryset = queryset.filter(config_id=config_id)

        # Filter by source table
        source_table_id = self.request.query_params.get('source_table')
        if source_table_id:
            queryset = queryset.filter(source_table_id=source_table_id)

        # Filter by status
        status_filter = self.request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)

        # Filter by triggered_by
        triggered_by = self.request.query_params.get('triggered_by')
        if triggered_by:
            queryset = queryset.filter(triggered_by=triggered_by)

        # Filter by target_record_id
        target_record_id = self.request.query_params.get('target_record_id')
        if target_record_id:
            queryset = queryset.filter(target_record_id=int(target_record_id))

        # Filter by date range
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        if start_date:
            queryset = queryset.filter(created_at__gte=start_date)
        if end_date:
            queryset = queryset.filter(created_at__lte=end_date)

        return queryset.order_by('-created_at')

    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """
        Get matching statistics

        Returns summary statistics for all matching operations
        """
        config_id = request.query_params.get('config')

        queryset = TableMatchingLog.objects.all()
        if config_id:
            queryset = queryset.filter(config_id=config_id)

        # Count by status
        status_counts = queryset.values('status').annotate(count=Count('id'))

        # Average match score
        avg_score = queryset.filter(match_score__isnull=False).aggregate(
            avg=Avg('match_score')
        )['avg']

        # Average processing time
        avg_processing_time = queryset.filter(processing_time_ms__isnull=False).aggregate(
            avg=Avg('processing_time_ms')
        )['avg']

        # Triggered by counts
        triggered_by_counts = queryset.values('triggered_by').annotate(count=Count('id'))

        return Response({
            'total_logs': queryset.count(),
            'status_breakdown': {item['status']: item['count'] for item in status_counts},
            'triggered_by_breakdown': {item['triggered_by']: item['count'] for item in triggered_by_counts},
            'average_match_score': round(avg_score, 2) if avg_score else 0,
            'average_processing_time_ms': round(avg_processing_time, 2) if avg_processing_time else 0,
        })


class PopupMetadataViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing popup metadata.
    Provides CRUD operations and user-specific popup retrieval.
    """
    queryset = PopupMetadata.objects.all()
    permission_classes = [AllowAny]  # Changed to AllowAny for development

    def get_serializer_class(self):
        if self.action == 'list':
            return PopupMetadataListSerializer
        return PopupMetadataSerializer

    def get_queryset(self):
        queryset = PopupMetadata.objects.all()

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset.order_by('-priority', '-created_at')

    @action(detail=False, methods=['get'])
    def for_user(self, request):
        """
        Get active popups for the current user based on their permissions.
        Filters by visibility settings and user's page access.
        """
        user = request.user
        popups = PopupMetadata.objects.filter(is_active=True)

        result = []
        for popup in popups:
            # Check visibility
            if popup.visibility_type == 'all':
                result.append(popup)
            elif popup.visibility_type == 'roles':
                # Check if user has any of the allowed roles
                user_groups = list(user.groups.values_list('name', flat=True)) if user.is_authenticated else []
                if any(role in popup.allowed_roles for role in user_groups):
                    result.append(popup)
                elif user.is_superuser:
                    result.append(popup)
            elif popup.visibility_type == 'page_access':
                # Check if user has access to the required page
                if popup.required_page:
                    # TODO: Implement page access check based on PermissionMetadata
                    result.append(popup)

        serializer = PopupMetadataSerializer(result, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def trigger(self, request, pk=None):
        """
        Trigger a popup and create history record.
        Accepts variable values in request body.
        """
        import re

        popup = self.get_object()
        user = request.user
        variable_values = request.data.get('variables', {})

        # Render content with variables
        rendered_content = popup.content_template
        for var_name, var_value in variable_values.items():
            rendered_content = rendered_content.replace(f'{{{var_name}}}', str(var_value))

        # Create history record
        history = PopupHistory.objects.create(
            popup=popup,
            user=user if user.is_authenticated else None,
            rendered_content=rendered_content,
            variable_values=variable_values,
            status='shown'
        )

        return Response({
            'id': history.id,
            'popup_id': popup.id,
            'popup_title': popup.display_title,
            'rendered_content': rendered_content,
            'auto_close_seconds': popup.auto_close_seconds,
            'show_close_button': popup.show_close_button,
        })


class PopupHistoryViewSet(viewsets.ModelViewSet):
    """
    ViewSet for popup history.
    Provides user notification history and mark-as-read functionality.
    """
    queryset = PopupHistory.objects.all()
    serializer_class = PopupHistorySerializer
    permission_classes = [AllowAny]  # Changed to AllowAny for development

    def get_queryset(self):
        queryset = PopupHistory.objects.all()
        user = getattr(self.request, 'user', None)

        # Filter by user if authenticated
        if user and user.is_authenticated:
            user_id = self.request.query_params.get('user_id')
            if user_id:
                queryset = queryset.filter(user_id=user_id)
            else:
                queryset = queryset.filter(user=user)

        # Filter by read status
        is_read = self.request.query_params.get('is_read')
        if is_read is not None:
            queryset = queryset.filter(is_read=is_read.lower() == 'true')

        return queryset.order_by('-shown_at')

    @action(detail=False, methods=['get'])
    def my_notifications(self, request):
        """
        Get notification history for the current user.
        Used for the notification bell icon.
        """
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return Response({'notifications': [], 'unread_count': 0})

        history = PopupHistory.objects.filter(user=user).order_by('-shown_at')[:50]
        unread_count = PopupHistory.objects.filter(user=user, is_read=False).count()

        serializer = PopupHistorySerializer(history, many=True)
        return Response({
            'notifications': serializer.data,
            'unread_count': unread_count,
        })

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        """
        Mark a notification as read.
        """
        history = self.get_object()
        history.is_read = True
        history.save()
        return Response({'status': 'success'})

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        """
        Mark all notifications as read for the current user.
        """
        user = request.user
        if user.is_authenticated:
            PopupHistory.objects.filter(user=user, is_read=False).update(is_read=True)
        return Response({'status': 'success'})

    @action(detail=True, methods=['post'])
    def close(self, request, pk=None):
        """
        Mark a popup as closed by user.
        """
        history = self.get_object()
        history.status = 'closed'
        history.closed_at = timezone.now()
        history.save()
        return Response({'status': 'success'})


# ==================== TRIGGER SYSTEM VIEWSETS ====================

class TriggerConfigViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing trigger configurations
    """
    from apps.metadata.models import TriggerConfig
    from apps.metadata.serializers import (
        TriggerConfigSerializer,
        TriggerConfigListSerializer,
        TriggerConfigCreateSerializer
    )

    queryset = TriggerConfig.objects.all()
    permission_classes = [AllowAny]  # TODO: Add proper permissions

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            from apps.metadata.serializers import TriggerConfigCreateSerializer
            return TriggerConfigCreateSerializer
        elif self.action == 'list':
            from apps.metadata.serializers import TriggerConfigListSerializer
            return TriggerConfigListSerializer
        from apps.metadata.serializers import TriggerConfigSerializer
        return TriggerConfigSerializer

    def get_queryset(self):
        from apps.metadata.models import TriggerConfig
        queryset = TriggerConfig.objects.all()

        # Filter by integration
        integration_id = self.request.query_params.get('integration')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        # Filter by trigger source
        trigger_source = self.request.query_params.get('trigger_source')
        if trigger_source:
            queryset = queryset.filter(trigger_source=trigger_source)

        return queryset.prefetch_related(
            'condition_groups__conditions__check_table',
            'actions'
        ).order_by('-priority', '-created_at')

    @action(detail=True, methods=['post'])
    def test(self, request, pk=None):
        """
        Test a trigger with sample payload
        """
        from apps.metadata.trigger_engine import TriggerEngine

        trigger = self.get_object()
        payload = request.data.get('payload', {})

        if not payload:
            return Response(
                {'error': 'Payload is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            engine = TriggerEngine()
            # Test conditions only
            condition_results, final_result = engine._evaluate_conditions(trigger, payload)
            should_trigger = engine._should_trigger(trigger, final_result)

            return Response({
                'trigger_name': trigger.trigger_name,
                'condition_results': condition_results,
                'final_result': final_result,
                'should_trigger': should_trigger,
                'trigger_logic': trigger.trigger_logic,
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class TriggerLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing trigger execution logs (read-only)
    """
    from apps.metadata.models import TriggerLog
    from apps.metadata.serializers import TriggerLogSerializer

    queryset = TriggerLog.objects.all()
    serializer_class = TriggerLogSerializer
    permission_classes = [AllowAny]  # TODO: Add proper permissions

    def get_queryset(self):
        from apps.metadata.models import TriggerLog
        queryset = TriggerLog.objects.all()

        # Filter by trigger config
        config_id = self.request.query_params.get('config')
        if config_id:
            queryset = queryset.filter(config_id=config_id)

        # Filter by integration
        integration_id = self.request.query_params.get('integration')
        if integration_id:
            queryset = queryset.filter(integration_id=integration_id)

        # Filter by status
        log_status = self.request.query_params.get('status')
        if log_status:
            queryset = queryset.filter(status=log_status)

        # Filter by date range
        date_from = self.request.query_params.get('date_from')
        if date_from:
            queryset = queryset.filter(triggered_at__gte=date_from)

        date_to = self.request.query_params.get('date_to')
        if date_to:
            queryset = queryset.filter(triggered_at__lte=date_to)

        return queryset.select_related(
            'config',
            'integration'
        ).order_by('-triggered_at')

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get trigger execution statistics
        """
        from apps.metadata.models import TriggerLog
        from django.db.models import Count, Avg, Q

        config_id = request.query_params.get('config')

        queryset = TriggerLog.objects.all()
        if config_id:
            queryset = queryset.filter(config_id=config_id)

        stats = queryset.aggregate(
            total=Count('id'),
            success=Count('id', filter=Q(status='success')),
            failed=Count('id', filter=Q(status='failed')),
            skipped=Count('id', filter=Q(status='skipped')),
            avg_execution_time=Avg('execution_time_ms')
        )

        return Response(stats)


class PDFTemplateViewSet(viewsets.ModelViewSet):
    """
    ViewSet for PDF Template management
    """
    queryset = PDFTemplate.objects.all()
    serializer_class = PDFTemplateSerializer
    permission_classes = [AllowAny]
    
    def perform_create(self, serializer):
        # Set created_by to current user
        serializer.save(created_by=self.request.user if self.request.user.is_authenticated else None)
    
    @action(detail=True, methods=['post'])
    def set_default(self, request, pk=None):
        """Set this template as default for its type"""
        template = self.get_object()
        
        # Unset all other defaults for this type
        PDFTemplate.objects.filter(
            template_type=template.template_type,
            is_default=True
        ).exclude(id=template.id).update(is_default=False)
        
        # Set this as default
        template.is_default = True
        template.save()
        
        return Response({
            'status': 'success',
            'message': f'{template.name} varsayılan template olarak ayarlandı'
        })
    
    @action(detail=True, methods=['get'])
    def preview(self, request, pk=None):
        """
        Generate a preview PDF using this template
        Returns a sample PDF with dummy data
        """
        template = self.get_object()
        
        # Import here to avoid circular imports
        from .export import generate_preview_pdf
        
        try:
            response = generate_preview_pdf(template)
            return response
        except Exception as e:
            return Response({
                'status': 'error',
                'message': f'Önizleme oluşturulamadı: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=False, methods=['get'])
    def get_default(self, request):
        """Get default template for a specific type"""
        template_type = request.query_params.get('type', 'table_pdf')
        
        try:
            template = PDFTemplate.objects.get(template_type=template_type, is_default=True)
            serializer = self.get_serializer(template)
            return Response(serializer.data)
        except PDFTemplate.DoesNotExist:
            return Response({
                'status': 'error',
                'message': 'Varsayılan template bulunamadı'
            }, status=status.HTTP_404_NOT_FOUND)


# TABLE RELATIONSHIPS VIEWSET
class TableRelationshipViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing table relationships.

    Endpoints:
    - GET /api/metadata/table-relationships/ - List all relationships
    - POST /api/metadata/table-relationships/ - Create new relationship
    - GET /api/metadata/table-relationships/{id}/ - Get details
    - PUT/PATCH /api/metadata/table-relationships/{id}/ - Update
    - DELETE /api/metadata/table-relationships/{id}/ - Delete
    - GET /api/metadata/table-relationships/by-table/{table_name}/ - Get by table
    """
    queryset = TableRelationship.objects.all()
    permission_classes = [AllowAny]  # TODO: Change to IsAuthenticated in production

    def get_serializer_class(self):
        """Use lightweight serializer for list view"""
        if self.action == 'list':
            return TableRelationshipListSerializer
        return TableRelationshipSerializer

    def get_queryset(self):
        """Filter relationships based on query parameters"""
        queryset = TableRelationship.objects.select_related(
            'source_table', 'target_table', 'created_by'
        ).all()

        # Filter by source table
        source_table = self.request.query_params.get('source_table')
        if source_table:
            queryset = queryset.filter(source_table__table_name=source_table)

        # Filter by target table
        target_table = self.request.query_params.get('target_table')
        if target_table:
            queryset = queryset.filter(target_table__table_name=target_table)

        # Filter by relationship type
        relationship_type = self.request.query_params.get('relationship_type')
        if relationship_type:
            queryset = queryset.filter(relationship_type=relationship_type)

        # Filter by status
        is_applied = self.request.query_params.get('is_applied_to_db')
        if is_applied is not None:
            queryset = queryset.filter(is_applied_to_db=is_applied.lower() == 'true')

        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')

        return queryset

    def perform_create(self, serializer):
        """Save relationship with current user as creator"""
        relationship = serializer.save(
            created_by=self.request.user if self.request.user.is_authenticated else None
        )

        # Auto-generate junction table name for M:N if not provided
        if relationship.relationship_type == 'many_to_many' and not relationship.junction_table_name:
            relationship.junction_table_name = f"{relationship.source_table.table_name}_{relationship.target_table.table_name}"
            relationship.save()

    @action(detail=False, methods=['get'], url_path='by-table/(?P<table_name>[^/.]+)')
    def by_table(self, request, table_name=None):
        """
        Get all relationships for a specific table (as source or target).

        Example: GET /api/metadata/table-relationships/by-table/customers/
        """
        try:
            relationships = TableRelationship.objects.filter(
                models.Q(source_table__table_name=table_name) |
                models.Q(target_table__table_name=table_name)
            ).select_related('source_table', 'target_table', 'created_by')

            serializer = self.get_serializer(relationships, many=True)
            return Response(serializer.data)
        except Exception as e:
            return Response({
                'status': 'error',
                'message': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'])
    def validate_relationship(self, request):
        """
        Validate a relationship before creating.
        Useful for checking if a relationship is valid without actually creating it.

        POST /api/metadata/table-relationships/validate_relationship/
        Body: Same as create relationship
        """
        serializer = self.get_serializer(data=request.data)

        try:
            serializer.is_valid(raise_exception=True)
            return Response({
                'status': 'valid',
                'message': 'Relationship is valid and can be created'
            })
        except serializers.ValidationError as e:
            return Response({
                'status': 'invalid',
                'errors': e.detail
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def apply(self, request, pk=None):
        """
        Apply relationship to actual database by creating FK constraint.

        POST /api/metadata/table-relationships/{id}/apply/

        Returns:
            - success: FK constraint created
            - error: Validation failed or DB error
        """
        relationship = self.get_object()

        # Check if already applied
        if relationship.is_applied_to_db:
            return Response({
                'status': 'error',
                'message': 'İlişki zaten veritabanına uygulanmış'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            from apps.metadata.utils import RelationshipManager

            manager = RelationshipManager()
            success, message = manager.apply_relationship(relationship)

            if success:
                relationship.is_applied_to_db = True
                relationship.save()

                self.logger.info(f"Applied relationship {relationship.id} to database")

                return Response({
                    'status': 'success',
                    'message': message
                })
            else:
                return Response({
                    'status': 'error',
                    'message': message
                }, status=status.HTTP_400_BAD_REQUEST)

        except Exception as e:
            self.logger.error(f"Error applying relationship {relationship.id}: {str(e)}", exc_info=True)
            return Response({
                'status': 'error',
                'message': f'Bir hata oluştu: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'])
    def remove(self, request, pk=None):
        """
        Remove FK constraint from database (keep metadata intact).

        POST /api/metadata/table-relationships/{id}/remove/

        Returns:
            - success: FK constraint removed
            - error: Not applied or DB error
        """
        relationship = self.get_object()

        # Check if applied
        if not relationship.is_applied_to_db:
            return Response({
                'status': 'error',
                'message': 'İlişki veritabanında aktif değil'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            from apps.metadata.utils import RelationshipManager

            manager = RelationshipManager()
            success, message = manager.remove_relationship(relationship)

            if success:
                relationship.is_applied_to_db = False
                relationship.save()

                self.logger.info(f"Removed relationship {relationship.id} from database")

                return Response({
                    'status': 'success',
                    'message': message
                })
            else:
                return Response({
                    'status': 'error',
                    'message': message
                }, status=status.HTTP_400_BAD_REQUEST)

        except Exception as e:
            self.logger.error(f"Error removing relationship {relationship.id}: {str(e)}", exc_info=True)
            return Response({
                'status': 'error',
                'message': f'Bir hata oluştu: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def destroy(self, request, *args, **kwargs):
        """
        Delete relationship.
        Note: This only deletes the metadata. To remove FK constraint from database,
        use the /remove/ action first (will be implemented in Week 2).
        """
        instance = self.get_object()

        if instance.is_applied_to_db:
            return Response({
                'status': 'error',
                'message': 'Bu ilişki veritabanında aktif. Önce veritabanından kaldırmalısınız.'
            }, status=status.HTTP_400_BAD_REQUEST)

        instance.delete()
        return Response({
            'status': 'success',
            'message': 'İlişki silindi'
        }, status=status.HTTP_204_NO_CONTENT)
