"""
Export functionality for tables
Generates PDF and Excel files based on table data
"""
from io import BytesIO
from django.http import HttpResponse
from django.db import connections
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from apps.database_manager.router import set_db_for_request, ensure_database_loaded
from .models import TableMetadata, PDFTemplate


def export_table_to_pdf(table_name, filters=None, user=None):
    """
    Export table data to PDF

    Args:
        table_name (str): Name of the table
        filters (dict): Optional filters
        user: User making the request (for permissions)

    Returns:
        HttpResponse with PDF content
    """
    try:
        # Get table metadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get PDF template (from table or default)
        if table_meta.pdf_template:
            template = table_meta.pdf_template
        else:
            # Use default template for table PDFs
            try:
                template = PDFTemplate.objects.get(template_type='table_pdf', is_default=True)
            except PDFTemplate.DoesNotExist:
                # Fallback: use first available template or None
                template = PDFTemplate.objects.filter(template_type='table_pdf').first()

        # Determine actual database table name
        # If this table has a parent, use the parent's table name
        if table_meta.parent_table:
            actual_db_table = table_meta.parent_table.table_name
            db_alias = table_meta.parent_table.database_alias
            print(f"📊 Export: {table_name} is child table, using parent table: {actual_db_table}")
        else:
            actual_db_table = table_name
            db_alias = table_meta.database_alias

        # Ensure correct database
        if db_alias != 'default':
            ensure_database_loaded(db_alias)
            set_db_for_request(db_alias)

        # Get visible columns - for child tables, use parent table's columns with overrides
        if table_meta.is_child and table_meta.parent_table:
            from .models import ColumnOverride

            # Get parent table's visible columns
            base_columns = table_meta.parent_table.columns.filter(is_visible_in_table=True).order_by('order')

            # Apply column overrides for this specific child table
            visible_columns = []
            column_override_map = {}

            # Get column overrides for this child table
            overrides = ColumnOverride.objects.filter(table=table_meta).select_related('column')
            column_override_map = {override.column_id: override for override in overrides}

            for col in base_columns:
                override = column_override_map.get(col.id)
                # If there's an override, check if column should be visible
                if override and override.is_visible_in_table is not None:
                    if override.is_visible_in_table:
                        visible_columns.append(col)
                else:
                    # No override or override is None, use parent's default
                    visible_columns.append(col)
        else:
            # Regular table or parent table - use its own columns
            visible_columns = list(table_meta.columns.filter(
                is_visible_in_table=True
            ).order_by('order'))

            if not visible_columns:
                # Fall back to all columns
                visible_columns = list(table_meta.columns.all().order_by('order'))

        # If no columns in metadata, introspect from database
        if not visible_columns:
            with connections[db_alias].cursor() as cursor:
                # Check if table exists and get its columns
                try:
                    cursor.execute(f"""
                        SELECT column_name
                        FROM information_schema.columns
                        WHERE table_name = %s
                        ORDER BY ordinal_position
                    """, [actual_db_table])

                    db_columns = cursor.fetchall()

                    if not db_columns:
                        raise ValueError(f'Table "{actual_db_table}" does not exist or has no columns')

                    # Use database column names directly
                    column_names = [col[0] for col in db_columns]
                    headers = [col[0].replace('_', ' ').title() for col in db_columns]

                    # Query with all columns
                    query = f"SELECT * FROM {actual_db_table}"
                    cursor.execute(query)
                    rows = cursor.fetchall()

                except Exception as e:
                    raise ValueError(f'Error introspecting table structure: {str(e)}')
        else:
            # Use metadata columns
            column_names = [col.column_name for col in visible_columns]
            headers = [col.display_name for col in visible_columns]

            # Build query
            select_clause = ', '.join(column_names)

            # Build WHERE clause for child table filters
            where_conditions = []
            filter_params = []

            # Add status filter conditions from table_config (for child tables)
            if table_meta.table_config:
                import json
                # Parse table_config if it's a string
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

            where_clause = ""
            if where_conditions:
                where_clause = "WHERE " + " AND ".join(where_conditions)

            # Execute query
            with connections[db_alias].cursor() as cursor:
                query = f"SELECT {select_clause} FROM {actual_db_table} {where_clause}"
                cursor.execute(query, filter_params)
                rows = cursor.fetchall()

        # Get template settings or use defaults
        if template:
            # Use template font
            if template.font_family == 'DejaVuSans':
                try:
                    from reportlab.pdfbase.ttfonts import TTFont
                    pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
                    pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
                    font_name = 'DejaVuSans'
                    font_name_bold = 'DejaVuSans-Bold'
                except:
                    font_name = 'Helvetica'
                    font_name_bold = 'Helvetica-Bold'
            else:
                # Map font family names to ReportLab font names
                font_map = {
                    'Helvetica': ('Helvetica', 'Helvetica-Bold'),
                    'Times': ('Times-Roman', 'Times-Bold'),
                    'Courier': ('Courier', 'Courier-Bold')
                }
                if template.font_family in font_map:
                    font_name, font_name_bold = font_map[template.font_family]
                else:
                    font_name = template.font_family
                    font_name_bold = template.font_family

            # Page size
            if template.page_size == 'A3':
                page_size = A3
            elif template.page_size == 'LETTER':
                page_size = LETTER
            else:
                page_size = A4

            # Orientation
            if template.orientation == 'landscape':
                page_size = landscape(page_size)
            else:
                page_size = portrait(page_size)

            margins = {
                'top': template.margin_top,
                'bottom': template.margin_bottom,
                'left': template.margin_left,
                'right': template.margin_right
            }
        else:
            # Fallback defaults
            try:
                from reportlab.pdfbase.ttfonts import TTFont
                pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
                pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
                font_name = 'DejaVuSans'
                font_name_bold = 'DejaVuSans-Bold'
            except:
                font_name = 'Helvetica'
                font_name_bold = 'Helvetica-Bold'
            page_size = landscape(A4)
            margins = {'top': 30, 'bottom': 18, 'left': 20, 'right': 20}

        # Create PDF
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=page_size,
            rightMargin=margins['right'],
            leftMargin=margins['left'],
            topMargin=margins['top'],
            bottomMargin=margins['bottom'],
        )

        # Container for elements
        elements = []

        # Styles
        styles = getSampleStyleSheet()

        # Add header if enabled in template
        if template and template.header_enabled:
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=styles['Heading1'],
                fontSize=template.header_font_size,
                fontName=font_name_bold,
                textColor=colors.HexColor(template.header_color),
                spaceAfter=20,
                alignment=1  # Center
            )

            header_text = template.header_text or table_name
            title = Paragraph(header_text, title_style)
            elements.append(title)
            elements.append(Spacer(1, 12))

        # Create cell style for data with word wrapping
        data_font_size = template.table_data_font_size if template else 6
        data_text_color = template.table_data_text_color if template else '#000000'

        cell_style = ParagraphStyle(
            'CellStyle',
            parent=styles['Normal'],
            fontSize=data_font_size,
            fontName=font_name,
            leading=data_font_size + 2,  # Line height
            textColor=colors.HexColor(data_text_color),
            wordWrap='CJK',  # Enable word wrapping
        )

        # Table data - use Paragraph objects for proper wrapping
        data = [headers]
        for row in rows:
            formatted_row = []
            for idx, val in enumerate(row):
                # Format cell value
                if visible_columns:
                    col = visible_columns[idx]
                    formatted_val = format_cell_value_for_export(val, col)
                else:
                    formatted_val = str(val) if val is not None else ''

                # Limit very long values but don't truncate dates/numbers
                str_val = str(formatted_val)
                if len(str_val) > 100:
                    str_val = str_val[:97] + '...'

                # Wrap in Paragraph for automatic text wrapping
                cell_para = Paragraph(str_val, cell_style)
                formatted_row.append(cell_para)
            data.append(formatted_row)

        # Calculate column widths based on content
        # Get page width
        page_width = page_size[0] - margins['left'] - margins['right']
        num_cols = len(headers)

        # Calculate optimal width for each column based on content
        col_widths = []
        for col_idx in range(num_cols):
            # Get header length
            header_text = str(headers[col_idx])
            max_len = len(header_text)

            # Sample first 10 rows to estimate content width
            for row_idx in range(min(10, len(data) - 1)):
                if row_idx + 1 < len(data):
                    cell_val = data[row_idx + 1][col_idx]
                    # Extract text from Paragraph if needed
                    if hasattr(cell_val, 'text'):
                        cell_text = cell_val.text
                    else:
                        cell_text = str(cell_val)
                    max_len = max(max_len, len(cell_text))

            # Convert character length to points (rough estimate: 1 char ≈ 4 points at font size 6)
            estimated_width = max_len * 3.5

            # Set minimum and maximum widths
            width = max(30, min(estimated_width, 120))
            col_widths.append(width)

        # Normalize widths to fit page
        total_width = sum(col_widths)
        if total_width > page_width:
            scale_factor = page_width / total_width
            col_widths = [w * scale_factor for w in col_widths]
        elif total_width < page_width * 0.8:
            # If too narrow, expand proportionally
            scale_factor = (page_width * 0.95) / total_width
            col_widths = [w * scale_factor for w in col_widths]

        # Create table with column widths
        t = Table(data, colWidths=col_widths, repeatRows=1)

        # Style - use template settings
        header_bg_color = colors.HexColor(template.table_header_bg_color) if template else colors.HexColor('#4A90E2')
        header_text_color = colors.HexColor(template.table_header_text_color) if template else colors.whitesmoke
        header_font_size = template.table_header_font_size if template else 7
        data_text_color = colors.HexColor(template.table_data_text_color) if template else colors.black
        border_width = template.table_border_width if template else 0.5
        border_color = colors.HexColor(template.table_border_color) if template else colors.grey

        # Padding values from template
        cell_padding_top = template.table_cell_padding_top if template else 4
        cell_padding_bottom = template.table_cell_padding_bottom if template else 4
        cell_padding_left = template.table_cell_padding_left if template else 3
        cell_padding_right = template.table_cell_padding_right if template else 3
        header_padding_top = template.table_cell_padding_top if template else 6
        header_padding_bottom = template.table_cell_padding_bottom if template else 6

        table_style = TableStyle([
            # Header
            ('BACKGROUND', (0, 0), (-1, 0), header_bg_color),
            ('TEXTCOLOR', (0, 0), (-1, 0), header_text_color),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('VALIGN', (0, 0), (-1, 0), 'MIDDLE'),
            ('FONTNAME', (0, 0), (-1, 0), font_name_bold),
            ('FONTSIZE', (0, 0), (-1, 0), header_font_size),
            ('BOTTOMPADDING', (0, 0), (-1, 0), header_padding_bottom),
            ('TOPPADDING', (0, 0), (-1, 0), header_padding_top),

            # Data rows
            ('TEXTCOLOR', (0, 1), (-1, -1), data_text_color),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 1), (-1, -1), 'TOP'),  # Top align for wrapped content
            ('TOPPADDING', (0, 1), (-1, -1), cell_padding_top),
            ('BOTTOMPADDING', (0, 1), (-1, -1), cell_padding_bottom),
            ('LEFTPADDING', (0, 0), (-1, -1), cell_padding_left),
            ('RIGHTPADDING', (0, 0), (-1, -1), cell_padding_right),

            # Grid
            ('GRID', (0, 0), (-1, -1), border_width, border_color),
            ('LINEBELOW', (0, 0), (-1, 0), 2, header_bg_color),
        ])

        # Add alternating row colors if enabled in template
        if template and template.table_row_alternating_colors:
            row_bg_color_1 = colors.HexColor(template.table_row_bg_color_1)
            row_bg_color_2 = colors.HexColor(template.table_row_bg_color_2)
            table_style.add('ROWBACKGROUNDS', (0, 1), (-1, -1), [row_bg_color_1, row_bg_color_2])
        elif not template:
            # Default behavior when no template
            table_style.add('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f5f5f5')])

        t.setStyle(table_style)
        elements.append(t)

        # Add footer if enabled in template
        if template and template.footer_enabled:
            elements.append(Spacer(1, 20))

            footer_parts = []

            # Add custom footer text if provided
            if template.footer_custom_text:
                footer_parts.append(template.footer_custom_text)

            # Add date/time if enabled
            if template.footer_date_time:
                from datetime import datetime
                footer_parts.append(datetime.now().strftime('%d.%m.%Y %H:%M'))

            # Page numbers will be added by reportlab automatically if needed
            # For now, we'll add a note about page count
            if template.footer_page_numbers:
                footer_parts.append('Sayfa numaraları otomatik eklenir')

            if footer_parts:
                footer_text = ' | '.join(footer_parts)
                footer_style = ParagraphStyle(
                    'Footer',
                    parent=styles['Normal'],
                    fontSize=template.footer_font_size,
                    fontName=font_name,
                    textColor=colors.grey,
                    alignment=1  # Center
                )
                footer_para = Paragraph(footer_text, footer_style)
                elements.append(footer_para)

        # Build PDF
        doc.build(elements)

        # Get PDF from buffer
        pdf = buffer.getvalue()
        buffer.close()

        # Create response
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{table_name}_export.pdf"'
        response.write(pdf)

        return response

    except Exception as e:
        raise Exception(f'PDF export failed: {str(e)}')


def export_table_to_excel(table_name, filters=None, user=None):
    """
    Export table data to Excel

    Args:
        table_name (str): Name of the table
        filters (dict): Optional filters
        user: User making the request (for permissions)

    Returns:
        HttpResponse with Excel content
    """
    try:
        # Get table metadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Determine actual database table name
        # If this table has a parent, use the parent's table name
        if table_meta.parent_table:
            actual_db_table = table_meta.parent_table.table_name
            db_alias = table_meta.parent_table.database_alias
            print(f"📊 Excel Export: {table_name} is child table, using parent table: {actual_db_table}")
        else:
            actual_db_table = table_name
            db_alias = table_meta.database_alias

        # Ensure correct database
        if db_alias != 'default':
            ensure_database_loaded(db_alias)
            set_db_for_request(db_alias)

        # Get visible columns - for child tables, use parent table's columns with overrides
        if table_meta.is_child and table_meta.parent_table:
            from .models import ColumnOverride

            # Get parent table's visible columns
            base_columns = table_meta.parent_table.columns.filter(is_visible_in_table=True).order_by('order')

            # Apply column overrides for this specific child table
            visible_columns = []
            column_override_map = {}

            # Get column overrides for this child table
            overrides = ColumnOverride.objects.filter(table=table_meta).select_related('column')
            column_override_map = {override.column_id: override for override in overrides}

            for col in base_columns:
                override = column_override_map.get(col.id)
                # If there's an override, check if column should be visible
                if override and override.is_visible_in_table is not None:
                    if override.is_visible_in_table:
                        visible_columns.append(col)
                else:
                    # No override or override is None, use parent's default
                    visible_columns.append(col)
        else:
            # Regular table or parent table - use its own columns
            visible_columns = list(table_meta.columns.filter(
                is_visible_in_table=True
            ).order_by('order'))

            if not visible_columns:
                # Fall back to all columns
                visible_columns = list(table_meta.columns.all().order_by('order'))

        # If no columns in metadata, introspect from database
        if not visible_columns:
            with connections[db_alias].cursor() as cursor:
                # Check if table exists and get its columns
                try:
                    cursor.execute(f"""
                        SELECT column_name
                        FROM information_schema.columns
                        WHERE table_name = %s
                        ORDER BY ordinal_position
                    """, [actual_db_table])

                    db_columns = cursor.fetchall()

                    if not db_columns:
                        raise ValueError(f'Table "{actual_db_table}" does not exist or has no columns')

                    # Use database column names directly
                    column_names = [col[0] for col in db_columns]
                    headers = [col[0].replace('_', ' ').title() for col in db_columns]

                    # Query with all columns
                    query = f"SELECT * FROM {actual_db_table}"
                    cursor.execute(query)
                    rows = cursor.fetchall()

                except Exception as e:
                    raise ValueError(f'Error introspecting table structure: {str(e)}')
        else:
            # Use metadata columns
            column_names = [col.column_name for col in visible_columns]
            headers = [col.display_name for col in visible_columns]

            # Build query
            select_clause = ', '.join(column_names)

            # Build WHERE clause for child table filters
            where_conditions = []
            filter_params = []

            # Add status filter conditions from table_config (for child tables)
            if table_meta.table_config:
                import json
                # Parse table_config if it's a string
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

            where_clause = ""
            if where_conditions:
                where_clause = "WHERE " + " AND ".join(where_conditions)

            # Execute query
            with connections[db_alias].cursor() as cursor:
                query = f"SELECT {select_clause} FROM {actual_db_table} {where_clause}"
                cursor.execute(query, filter_params)
                rows = cursor.fetchall()

        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = table_meta.display_name[:31]  # Excel sheet name limit

        # Header styling
        header_fill = PatternFill(start_color='4A90E2', end_color='4A90E2', fill_type='solid')
        header_font = Font(bold=True, color='FFFFFF', size=12)
        header_alignment = Alignment(horizontal='center', vertical='center')

        border_style = Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        )

        # Write headers
        if visible_columns:
            # Use metadata column display names
            for col_idx, col in enumerate(visible_columns, start=1):
                cell = ws.cell(row=1, column=col_idx, value=col.display_name)
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = header_alignment
                cell.border = border_style

                # Auto-width
                ws.column_dimensions[cell.column_letter].width = max(
                    len(str(col.display_name)) + 2,
                    15
                )
        else:
            # Use introspected headers
            for col_idx, header in enumerate(headers, start=1):
                cell = ws.cell(row=1, column=col_idx, value=header)
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = header_alignment
                cell.border = border_style

                # Auto-width
                ws.column_dimensions[cell.column_letter].width = max(
                    len(str(header)) + 2,
                    15
                )

        # Write data
        for row_idx, row in enumerate(rows, start=2):
            for col_idx, val in enumerate(row, start=1):
                # Format cell value - if we have metadata columns, use them; otherwise use simple formatting
                if visible_columns:
                    col = list(visible_columns)[col_idx - 1]
                    formatted_val = format_cell_value_for_export(val, col)
                else:
                    # Simple formatting without column metadata
                    formatted_val = str(val) if val is not None else ''

                cell = ws.cell(row=row_idx, column=col_idx, value=formatted_val)
                cell.border = border_style
                cell.alignment = Alignment(horizontal='left', vertical='center')

                # Alternating row colors
                if row_idx % 2 == 0:
                    cell.fill = PatternFill(start_color='F0F0F0', end_color='F0F0F0', fill_type='solid')

        # Freeze header row
        ws.freeze_panes = 'A2'

        # Save to buffer
        buffer = BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        # Create response
        response = HttpResponse(
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="{table_name}_export.xlsx"'
        response.write(buffer.getvalue())

        return response

    except Exception as e:
        raise Exception(f'Excel export failed: {str(e)}')


def format_cell_value_for_export(value, column):
    """Format cell value based on column data type"""
    if value is None or value == '':
        return '-'

    if column.data_type == 'date':
        try:
            from datetime import datetime
            if isinstance(value, str):
                value = datetime.fromisoformat(value)
            return value.strftime('%d.%m.%Y')
        except:
            return str(value)

    elif column.data_type == 'datetime':
        try:
            from datetime import datetime
            if isinstance(value, str):
                value = datetime.fromisoformat(value)
            return value.strftime('%d.%m.%Y %H:%M')
        except:
            return str(value)

    elif column.data_type == 'boolean':
        return 'Evet' if value else 'Hayır'

    elif column.data_type == 'number':
        try:
            return float(value)
        except:
            return str(value)

    return str(value)


def generate_preview_pdf(template):
    """
    Generate a preview PDF using template settings with sample data
    
    Args:
        template: PDFTemplate instance
    
    Returns:
        HttpResponse with PDF content
    """
    from io import BytesIO
    from django.http import HttpResponse
    from reportlab.lib.pagesizes import A4, A3, LETTER, landscape, portrait
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    
    try:
        # Register font
        if template.font_family == 'DejaVuSans':
            try:
                pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
                pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
                font_name = 'DejaVuSans'
                font_name_bold = 'DejaVuSans-Bold'
            except:
                font_name = 'Helvetica'
                font_name_bold = 'Helvetica-Bold'
        else:
            # Map font family names to ReportLab font names
            font_map = {
                'Helvetica': ('Helvetica', 'Helvetica-Bold'),
                'Times': ('Times-Roman', 'Times-Bold'),
                'Courier': ('Courier', 'Courier-Bold')
            }
            if template.font_family in font_map:
                font_name, font_name_bold = font_map[template.font_family]
            else:
                font_name = template.font_family
                font_name_bold = template.font_family
        
        # Page size
        if template.page_size == 'A3':
            page_size = A3
        elif template.page_size == 'LETTER':
            page_size = LETTER
        else:
            page_size = A4
        
        # Orientation
        if template.orientation == 'landscape':
            page_size = landscape(page_size)
        else:
            page_size = portrait(page_size)
        
        # Create PDF
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=page_size,
            rightMargin=template.margin_right,
            leftMargin=template.margin_left,
            topMargin=template.margin_top,
            bottomMargin=template.margin_bottom,
        )
        
        elements = []
        styles = getSampleStyleSheet()
        
        # Header
        if template.header_enabled:
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=styles['Heading1'],
                fontSize=template.header_font_size,
                fontName=font_name_bold,
                textColor=colors.HexColor(template.header_color),
                spaceAfter=20,
                alignment=1  # Center
            )
            
            header_text = template.header_text or "Örnek Tablo"
            title = Paragraph(header_text, title_style)
            elements.append(title)
            elements.append(Spacer(1, 12))
        
        # Sample data
        headers = ['ID', 'Ad Soyad', 'Departman', 'Pozisyon', 'Maaş', 'Başlangıç']
        sample_data = [
            ['1', 'Ahmet Yılmaz', 'Yazılım', 'Senior Developer', '25.000 TL', '01.01.2020'],
            ['2', 'Ayşe Demir', 'İnsan Kaynakları', 'HR Manager', '22.000 TL', '15.03.2019'],
            ['3', 'Mehmet Kaya', 'Pazarlama', 'Marketing Specialist', '18.000 TL', '10.06.2021'],
            ['4', 'Zeynep Şahin', 'Muhasebe', 'Accountant', '20.000 TL', '05.09.2020'],
            ['5', 'Can Öztürk', 'Satış', 'Sales Manager', '28.000 TL', '20.02.2018'],
        ]
        
        # Create cell style for data
        cell_style = ParagraphStyle(
            'CellStyle',
            parent=styles['Normal'],
            fontSize=template.table_data_font_size,
            fontName=font_name,
            leading=template.table_data_font_size + 2,
            textColor=colors.HexColor(template.table_data_text_color),
            wordWrap='CJK',
        )
        
        # Build table data with Paragraph wrapping
        data = [headers]
        for row in sample_data:
            formatted_row = []
            for val in row:
                cell_para = Paragraph(str(val), cell_style)
                formatted_row.append(cell_para)
            data.append(formatted_row)
        
        # Calculate column widths
        page_width = page_size[0] - template.margin_left - template.margin_right
        num_cols = len(headers)
        col_widths = [page_width / num_cols] * num_cols
        
        # Create table
        t = Table(data, colWidths=col_widths, repeatRows=1)
        
        # Apply styles
        table_style = TableStyle([
            # Header
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(template.table_header_bg_color)),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor(template.table_header_text_color)),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('VALIGN', (0, 0), (-1, 0), 'MIDDLE'),
            ('FONTNAME', (0, 0), (-1, 0), font_name_bold),
            ('FONTSIZE', (0, 0), (-1, 0), template.table_header_font_size),
            ('BOTTOMPADDING', (0, 0), (-1, 0), template.table_cell_padding_bottom + 2),
            ('TOPPADDING', (0, 0), (-1, 0), template.table_cell_padding_top + 2),
            
            # Data rows
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 1), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 1), (-1, -1), template.table_cell_padding_top),
            ('BOTTOMPADDING', (0, 1), (-1, -1), template.table_cell_padding_bottom),
            ('LEFTPADDING', (0, 0), (-1, -1), template.table_cell_padding_left),
            ('RIGHTPADDING', (0, 0), (-1, -1), template.table_cell_padding_right),
            
            # Grid
            ('GRID', (0, 0), (-1, -1), template.table_border_width, colors.HexColor(template.table_border_color)),
            ('LINEBELOW', (0, 0), (-1, 0), 2, colors.HexColor(template.table_header_bg_color)),
            
            # Alternating row colors
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [
                colors.HexColor(template.table_row_bg_color_1),
                colors.HexColor(template.table_row_bg_color_2)
            ]),
        ])
        
        t.setStyle(table_style)
        elements.append(t)
        
        # Build PDF
        doc.build(elements)
        
        # Return response
        pdf = buffer.getvalue()
        buffer.close()
        
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'inline; filename="preview_{template.name}.pdf"'
        response.write(pdf)
        
        return response
        
    except Exception as e:
        raise Exception(f'Preview PDF generation failed: {str(e)}')
