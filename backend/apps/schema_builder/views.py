"""
Schema Builder Views
Create database tables and metadata through API
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from django.db import connections, transaction
from apps.metadata.models import TableMetadata, ColumnMetadata


# PostgreSQL compatible data type mapping
DATA_TYPE_SQL_MAP = {
    'string': 'TEXT',
    'number': 'INTEGER',
    'boolean': 'BOOLEAN',
    'date': 'DATE',
    'datetime': 'TIMESTAMP WITH TIME ZONE',
    'email': 'TEXT',
    'phone': 'TEXT',
    'url': 'TEXT',
}


@api_view(['POST'])
@permission_classes([AllowAny])
def create_table_with_metadata(request):
    """
    Create a database table and its metadata in one operation

    POST /api/schema/create-table/
    Body:
    {
        "table_name": "customers",
        "display_name": "Müşteriler",
        "database_alias": "default",
        "icon": "👤",
        "description": "...",
        "columns": [
            {
                "column_name": "name",
                "display_name": "İsim",
                "data_type": "string",
                "input_type": "text",
                "is_visible_in_table": true,
                "is_visible_in_form": true,
                "is_required": true,
                ...
            }
        ]
    }
    """
    try:
        # Extract data
        table_name = request.data.get('table_name')
        display_name = request.data.get('display_name')
        database_alias = request.data.get('database_alias', 'default')
        display_location = request.data.get('display_location', 'page')
        icon = request.data.get('icon', '📋')
        description = request.data.get('description', '')
        default_page_size = request.data.get('default_page_size', 25)
        default_sort_column = request.data.get('default_sort_column', 'id')
        default_sort_order = request.data.get('default_sort_order', 'desc')
        allow_export_pdf = request.data.get('allow_export_pdf', True)
        allow_export_excel = request.data.get('allow_export_excel', True)
        columns = request.data.get('columns', [])

        # Parent/Child tablo parametreleri
        is_parent = request.data.get('is_parent', False)
        is_child = request.data.get('is_child', False)
        parent_table_name = request.data.get('parent_table')  # table_name of parent
        parent_visibility = request.data.get('parent_visibility', 'sidebar')

        # Mevcut tablo kullanma parametreleri (DEPRECATED - artık kullanılmıyor)
        base_table_name = request.data.get('base_table_name')
        base_table_columns = request.data.get('base_table_columns', [])
        copy_data = request.data.get('copy_data', False)

        # Validate
        if not table_name or not display_name:
            return Response({
                'status': 'error',
                'message': 'table_name ve display_name gerekli'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Validate child table requirements
        if is_child and not parent_table_name:
            return Response({
                'status': 'error',
                'message': 'Child tablo için parent_table gerekli'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get parent table reference if child table
        parent_table_obj = None
        if is_child and parent_table_name:
            try:
                parent_table_obj = TableMetadata.objects.get(table_name=parent_table_name)
            except TableMetadata.DoesNotExist:
                return Response({
                    'status': 'error',
                    'message': f'Parent tablo {parent_table_name} bulunamadı'
                }, status=status.HTTP_404_NOT_FOUND)

        # Get base table columns if using existing table
        all_columns = []
        base_column_objects = []

        if base_table_name and base_table_columns:
            # Fetch base table metadata
            try:
                base_table_meta = TableMetadata.objects.get(table_name=base_table_name)
                # Get selected columns from base table
                base_column_objects = ColumnMetadata.objects.filter(
                    table=base_table_meta,
                    column_name__in=base_table_columns
                ).exclude(column_name__in=['id', 'created_at']).order_by('order')

                # Convert to column dict format
                for col in base_column_objects:
                    all_columns.append({
                        'column_name': col.column_name,
                        'display_name': col.display_name,
                        'data_type': col.data_type,
                        'input_type': col.input_type,
                        'is_visible_in_table': col.is_visible_in_table,
                        'is_visible_in_form': col.is_visible_in_form,
                        'is_required': col.is_required,
                        'is_sortable': col.is_sortable,
                        'is_filterable': col.is_filterable,
                        'is_unique': col.is_unique,
                        'max_length': col.max_length,
                        'min_value': col.min_value,
                        'max_value': col.max_value,
                        'validation_regex': col.validation_regex,
                        'options': col.options,
                        'options_source': col.options_source,
                        'default_value': col.default_value,
                        'from_base_table': True
                    })
            except TableMetadata.DoesNotExist:
                return Response({
                    'status': 'error',
                    'message': f'Base table {base_table_name} bulunamadı'
                }, status=status.HTTP_404_NOT_FOUND)

        # Add new custom columns (these go on the right)
        for col in columns:
            col['from_base_table'] = False
            all_columns.append(col)

        # Validate columns (skip for child tables - they inherit from parent)
        if not is_child and len(all_columns) == 0:
            return Response({
                'status': 'error',
                'message': 'En az bir kolon gerekli (mevcut tabloda veya yeni kolonlar)'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Build SQL CREATE TABLE statement
        column_defs = []
        for col in all_columns:
            col_name = col['column_name']
            col_type = DATA_TYPE_SQL_MAP.get(col['data_type'], 'TEXT')
            not_null = ' NOT NULL' if col.get('is_required', False) else ''
            default = f" DEFAULT '{col['default_value']}'" if col.get('default_value') else ''

            column_defs.append(f"{col_name} {col_type}{not_null}{default}")

        create_sql = f"""
        CREATE TABLE IF NOT EXISTS {table_name} (
            id SERIAL PRIMARY KEY,
            {', '.join(column_defs)},
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """

        # Execute in transaction
        with transaction.atomic():
            # 1. Create database table (SKIP for child tables - they use parent's table)
            if not is_child:
                conn = connections[database_alias]
                with conn.cursor() as cursor:
                    cursor.execute(create_sql)

                # 1b. Copy data from base table if requested
                if copy_data and base_table_name and base_table_columns:
                    # Build INSERT INTO ... SELECT statement
                    # Only copy selected columns
                    selected_cols = ', '.join(base_table_columns)
                    copy_sql = f"""
                    INSERT INTO {table_name} ({selected_cols})
                    SELECT {selected_cols}
                    FROM {base_table_name}
                    """
                    with conn.cursor() as cursor:
                        cursor.execute(copy_sql)
                        copied_rows = cursor.rowcount

            # 2. Create table metadata
            table_metadata = TableMetadata.objects.create(
                table_name=table_name,
                display_name=display_name,
                database_alias=database_alias,
                display_location=display_location,
                icon=icon,
                description=description,
                default_page_size=default_page_size,
                default_sort_column=default_sort_column,
                default_sort_order=default_sort_order,
                allow_export_pdf=allow_export_pdf,
                allow_export_excel=allow_export_excel,
                is_parent=is_parent,
                is_child=is_child,
                parent_table=parent_table_obj,
                parent_visibility=parent_visibility if is_parent else 'sidebar'  # Use default for non-parent tables
            )

            # 3-5. Create column metadata (SKIP for child tables - they inherit from parent)
            if not is_child:
                # 3. Create ID column metadata
                ColumnMetadata.objects.create(
                    table=table_metadata,
                    column_name='id',
                    display_name='ID',
                    data_type='number',
                    input_type='number',
                    is_visible_in_table=True,
                    is_visible_in_form=False,
                    is_sortable=True,
                    is_filterable=True,
                    order=0
                )

                # 4. Create column metadata for each column (base + new)
                for idx, col in enumerate(all_columns, start=1):
                    ColumnMetadata.objects.create(
                        table=table_metadata,
                        column_name=col['column_name'],
                        display_name=col['display_name'],
                        data_type=col['data_type'],
                        input_type=col['input_type'],
                        is_visible_in_table=col.get('is_visible_in_table', True),
                        is_visible_in_form=col.get('is_visible_in_form', True),
                        is_sortable=col.get('is_sortable', True),
                        is_filterable=col.get('is_filterable', True),
                        is_required=col.get('is_required', False),
                        is_unique=col.get('is_unique', False),
                        max_length=col.get('max_length'),
                        min_value=col.get('min_value'),
                        max_value=col.get('max_value'),
                        validation_regex=col.get('validation_regex', ''),
                        options=col.get('options'),
                        options_source=col.get('options_source', ''),
                        default_value=col.get('default_value', ''),
                        order=idx
                    )

                # 5. Create created_at column metadata
                ColumnMetadata.objects.create(
                    table=table_metadata,
                    column_name='created_at',
                    display_name='Oluşturma Tarihi',
                    data_type='datetime',
                    input_type='datetime',
                    is_visible_in_table=True,
                    is_visible_in_form=False,
                    is_sortable=True,
                    is_filterable=True,
                    order=len(all_columns) + 1
                )

        # Build success message
        if is_child:
            message = f'{table_name} child tablosu başarıyla oluşturuldu (parent: {parent_table_name})'
        elif is_parent:
            message = f'{table_name} parent tablosu başarıyla oluşturuldu'
        else:
            message = f'{table_name} tablosu ve metadata başarıyla oluşturuldu'

        if copy_data and base_table_name and base_table_columns:
            message += f' ({len(base_table_columns)} kolon {base_table_name} tablosundan kopyalandı'
            if copied_rows > 0:
                message += f', {copied_rows} satır veri kopyalandı'
            message += ')'

        return Response({
            'status': 'success',
            'message': message,
            'table_id': table_metadata.id,
            'table_name': table_name,
            'columns_created': len(all_columns) + 2 if not is_child else 0,  # Child tables have no own columns
            'base_columns': len(base_column_objects) if base_column_objects else 0,
            'new_columns': len(columns) if not is_child else 0,
            'data_copied': copied_rows if (copy_data and base_table_name) else 0,
            'is_parent': is_parent,
            'is_child': is_child,
            'parent_table': parent_table_name if is_child else None
        })

    except Exception as e:
        return Response({
            'status': 'error',
            'message': f'Tablo oluşturma hatası: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def add_column_to_table(request):
    """
    Add a column to an existing table (both DB and metadata)

    POST /api/schema/add-column/
    Body:
    {
        "table_name": "customers",
        "column_name": "phone",
        "display_name": "Telefon",
        "data_type": "string",
        "input_type": "text",
        "is_required": false,
        "default_value": "",
        ...
    }
    """
    try:
        table_name = request.data.get('table_name')
        column_name = request.data.get('column_name')
        display_name = request.data.get('display_name')
        data_type = request.data.get('data_type', 'string')

        if not all([table_name, column_name, display_name]):
            return Response({
                'status': 'error',
                'message': 'table_name, column_name ve display_name gerekli'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get table metadata
        try:
            table_metadata = TableMetadata.objects.get(table_name=table_name)
        except TableMetadata.DoesNotExist:
            return Response({
                'status': 'error',
                'message': f'{table_name} tablosu metadata\'da bulunamadı'
            }, status=status.HTTP_404_NOT_FOUND)

        # Build ALTER TABLE statement
        col_type = DATA_TYPE_SQL_MAP.get(data_type, 'TEXT')
        not_null = ' NOT NULL' if request.data.get('is_required', False) else ''
        default = f" DEFAULT '{request.data.get('default_value')}'" if request.data.get('default_value') else ''

        alter_sql = f"ALTER TABLE {table_name} ADD COLUMN {column_name} {col_type}{not_null}{default}"

        with transaction.atomic():
            # 1. Add column to database
            database_alias = table_metadata.database_alias
            conn = connections[database_alias]
            with conn.cursor() as cursor:
                cursor.execute(alter_sql)

            # 2. Get max order
            max_order = ColumnMetadata.objects.filter(table=table_metadata).count()

            # 3. Create column metadata
            ColumnMetadata.objects.create(
                table=table_metadata,
                column_name=column_name,
                display_name=display_name,
                data_type=data_type,
                input_type=request.data.get('input_type', 'text'),
                is_visible_in_table=request.data.get('is_visible_in_table', True),
                is_visible_in_form=request.data.get('is_visible_in_form', True),
                is_sortable=request.data.get('is_sortable', True),
                is_filterable=request.data.get('is_filterable', True),
                is_required=request.data.get('is_required', False),
                is_unique=request.data.get('is_unique', False),
                max_length=request.data.get('max_length'),
                validation_regex=request.data.get('validation_regex', ''),
                options=request.data.get('options'),
                default_value=request.data.get('default_value', ''),
                order=max_order
            )

        return Response({
            'status': 'success',
            'message': f'{column_name} kolonu {table_name} tablosuna eklendi'
        })

    except Exception as e:
        return Response({
            'status': 'error',
            'message': f'Kolon ekleme hatası: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
