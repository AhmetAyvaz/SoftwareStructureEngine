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
from .models import TableMetadata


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

        # Ensure correct database
        if table_meta.database_alias != 'default':
            ensure_database_loaded(table_meta.database_alias)
            set_db_for_request(table_meta.database_alias)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            raise ValueError('No visible columns configured')

        column_names = [col.column_name for col in visible_columns]
        headers = [col.display_name for col in visible_columns]

        # Build query
        select_clause = ', '.join(column_names)

        # Execute query
        with connections[table_meta.database_alias].cursor() as cursor:
            query = f"SELECT {select_clause} FROM {table_name}"

            # TODO: Add filter support
            # if filters:
            #     where_clause = build_where_clause(filters)
            #     query += f" WHERE {where_clause}"

            cursor.execute(query)
            rows = cursor.fetchall()

        # Create PDF
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            rightMargin=30,
            leftMargin=30,
            topMargin=30,
            bottomMargin=18,
        )

        # Container for elements
        elements = []

        # Styles
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#1a1a1a'),
            spaceAfter=30,
            alignment=1  # Center
        )

        # Title
        title = Paragraph(table_meta.display_name, title_style)
        elements.append(title)
        elements.append(Spacer(1, 12))

        # Table data
        data = [headers]
        for row in rows:
            formatted_row = []
            for idx, val in enumerate(row):
                col = visible_columns[idx]
                formatted_val = format_cell_value_for_export(val, col)
                formatted_row.append(formatted_val)
            data.append(formatted_row)

        # Create table
        t = Table(data, repeatRows=1)

        # Style
        table_style = TableStyle([
            # Header
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4A90E2')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),

            # Data rows
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6),

            # Grid
            ('GRID', (0, 0), (-1, -1), 1, colors.black),

            # Alternating row colors
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
        ])

        t.setStyle(table_style)
        elements.append(t)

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

        # Ensure correct database
        if table_meta.database_alias != 'default':
            ensure_database_loaded(table_meta.database_alias)
            set_db_for_request(table_meta.database_alias)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            raise ValueError('No visible columns configured')

        column_names = [col.column_name for col in visible_columns]

        # Build query
        select_clause = ', '.join(column_names)

        # Execute query
        with connections[table_meta.database_alias].cursor() as cursor:
            query = f"SELECT {select_clause} FROM {table_name}"
            cursor.execute(query)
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

        # Write data
        for row_idx, row in enumerate(rows, start=2):
            for col_idx, (val, col) in enumerate(zip(row, visible_columns), start=1):
                formatted_val = format_cell_value_for_export(val, col)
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
