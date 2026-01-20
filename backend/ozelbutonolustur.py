"""
ozelbutonolustur.py - Custom Button Actions

This file contains all custom functions that are triggered by button clicks in the UI.
Each function receives row_id and request_data parameters.

Function Signature:
    def function_name(row_id, request_data, db_alias='default'):
        '''
        Args:
            row_id (int): The ID of the row being acted upon
            request_data (dict): Additional data from the request (user, params, etc.)
            db_alias (str): Database alias to use for this operation

        Returns:
            dict: Response with 'status', 'message', and optional 'data'
        '''
        return {
            'status': 'success',  # or 'error'
            'message': 'Operation completed',
            'data': {...}  # optional
        }

Example Functions:
"""
from django.db import connections
from datetime import datetime


def ornek_buton_fonksiyonu(row_id, request_data, db_alias='default'):
    """
    Example button function - Demonstrates basic structure
    """
    user = request_data.get('user')

    return {
        'status': 'success',
        'message': f'Button clicked by {user.username} for row {row_id}',
        'data': {
            'row_id': row_id,
            'timestamp': datetime.now().isoformat()
        }
    }


def kayit_onayla(row_id, request_data, db_alias='default'):
    """
    Approve a record - Sets status to 'approved'
    """
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                """
                UPDATE invoices
                SET status = 'approved', approved_at = NOW(), approved_by = %s
                WHERE id = %s
                """,
                [request_data['user'].id, row_id]
            )

        return {
            'status': 'success',
            'message': 'Kayıt başarıyla onaylandı',
            'data': {'row_id': row_id}
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Onaylama sırasında hata: {str(e)}'
        }


def kayit_reddet(row_id, request_data, db_alias='default'):
    """
    Reject a record - Sets status to 'rejected'
    """
    try:
        reason = request_data.get('params', {}).get('reason', 'No reason provided')

        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                """
                UPDATE invoices
                SET status = 'rejected', rejected_at = NOW(),
                    rejected_by = %s, rejection_reason = %s
                WHERE id = %s
                """,
                [request_data['user'].id, reason, row_id]
            )

        return {
            'status': 'success',
            'message': 'Kayıt reddedildi',
            'data': {'row_id': row_id, 'reason': reason}
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Red işlemi sırasında hata: {str(e)}'
        }


def save_dialog_record(row_id, request_data, db_alias='default'):
    """
    Dialog Kaydet butonu - Additional operations after save
    (Column mappings already handled by execute_button)
    """
    print(f"📝 save_dialog_record called for row_id: {row_id}")

    # You can add custom logic here after the record is saved
    # For example: send notification, log action, trigger workflow, etc.

    return {
        'status': 'success',
        'message': 'Kayıt başarıyla kaydedildi',
        'data': {'row_id': row_id}
    }


def delete_dialog_record(row_id, request_data, db_alias='default'):
    """
    Dialog Sil butonu - Delete record
    (Column mappings already handled by execute_button)
    """
    from django.db import connections
    from apps.metadata.models import RowMetadata

    print(f"🗑️ delete_dialog_record called for row_id: {row_id}")

    # Get table name from request_data
    table_name = request_data.get('params', {}).get('table_name')

    if not table_name:
        print(f"⚠️  Warning: table_name not provided in request_data")
        # Try to infer from button/dialog context if available
        # For now, we'll just skip the delete
        return {
            'status': 'error',
            'message': 'Table name not provided',
            'data': {'row_id': row_id}
        }

    try:
        # 1. Delete from actual database table
        with connections[db_alias].cursor() as cursor:
            query = f"DELETE FROM {table_name} WHERE id = %s"
            cursor.execute(query, [row_id])
            rows_deleted = cursor.rowcount
            print(f"   ✅ Deleted {rows_deleted} row(s) from {table_name}")

        # 2. Clean up RowMetadata for this record
        # Check both the table itself and any parent/child relationships
        deleted_metadata_count = RowMetadata.objects.filter(
            table_name=table_name,
            row_id=row_id
        ).delete()[0]

        if deleted_metadata_count > 0:
            print(f"   ✅ Cleaned up {deleted_metadata_count} RowMetadata record(s)")

        # Also check for child table metadata (e.g., atama_i_slemleri for records)
        # This handles cases where metadata is stored with a different table name
        from apps.metadata.models import TableMetadata
        try:
            table_meta = TableMetadata.objects.get(table_name=table_name)
            # Find child tables that use this table as parent
            child_tables = TableMetadata.objects.filter(parent_table=table_meta)
            for child_table in child_tables:
                child_deleted = RowMetadata.objects.filter(
                    table_name=child_table.table_name,
                    row_id=row_id
                ).delete()[0]
                if child_deleted > 0:
                    print(f"   ✅ Cleaned up {child_deleted} RowMetadata from child table {child_table.table_name}")
        except TableMetadata.DoesNotExist:
            pass  # Table metadata not found, skip child cleanup

        return {
            'status': 'success',
            'message': 'Kayıt ve ilgili metadata başarıyla silindi',
            'data': {'row_id': row_id, 'rows_deleted': rows_deleted}
        }

    except Exception as e:
        print(f"   ❌ Error deleting record: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            'status': 'error',
            'message': f'Silme işlemi başarısız: {str(e)}',
            'data': {'row_id': row_id}
        }


def pdf_olustur(row_id, request_data, db_alias='default'):
    """
    Generate PDF for a single row - Uses metadata export system
    """
    from io import BytesIO
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch
    import base64
    from datetime import datetime

    try:
        # Get table metadata to know which table we're working with
        table_name = request_data.get('table_name', 'invoices')  # Default to invoices if not specified

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            return {
                'status': 'error',
                'message': 'Görünür kolon bulunamadı'
            }

        column_names = [col.column_name for col in visible_columns]
        headers = [col.display_name for col in visible_columns]

        # Get row data
        with connections[db_alias].cursor() as cursor:
            select_clause = ', '.join(column_names)
            query = f"SELECT {select_clause} FROM {table_name} WHERE id = %s"
            cursor.execute(query, [row_id])
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': 'Kayıt bulunamadı'
                }

        # Create PDF in memory
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=30,
            leftMargin=30,
            topMargin=30,
            bottomMargin=18,
        )

        elements = []
        styles = getSampleStyleSheet()

        # Title
        title_text = f"{table_meta.display_name} - Detay Rapor"
        title = Paragraph(title_text, styles['Heading1'])
        elements.append(title)
        elements.append(Spacer(1, 12))

        # Info
        date_text = f"Oluşturulma: {datetime.now().strftime('%d.%m.%Y %H:%M')}"
        date_para = Paragraph(date_text, styles['Normal'])
        elements.append(date_para)
        elements.append(Spacer(1, 20))

        # Table data (vertical layout - field: value)
        data = []
        for idx, (header, value) in enumerate(zip(headers, row)):
            # Format value based on column type
            col = visible_columns[idx]
            if value is None or value == '':
                formatted_val = '-'
            elif col.data_type == 'date':
                try:
                    formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y')
                except:
                    formatted_val = str(value)
            elif col.data_type == 'datetime':
                try:
                    formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y %H:%M')
                except:
                    formatted_val = str(value)
            elif col.data_type == 'boolean':
                formatted_val = 'Evet' if value else 'Hayır'
            else:
                formatted_val = str(value)

            data.append([header, formatted_val])

        # Create table
        t = Table(data, colWidths=[2.5*inch, 4*inch])

        # Style
        table_style = TableStyle([
            # Header column (field names)
            ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#4A90E2')),
            ('TEXTCOLOR', (0, 0), (0, -1), colors.whitesmoke),
            ('ALIGN', (0, 0), (0, -1), 'RIGHT'),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (0, -1), 10),
            ('RIGHTPADDING', (0, 0), (0, -1), 12),

            # Value column
            ('BACKGROUND', (1, 0), (1, -1), colors.white),
            ('TEXTCOLOR', (1, 0), (1, -1), colors.black),
            ('ALIGN', (1, 0), (1, -1), 'LEFT'),
            ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
            ('FONTSIZE', (1, 0), (1, -1), 10),

            # Grid
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ])

        t.setStyle(table_style)
        elements.append(t)

        # Build PDF
        doc.build(elements)

        # Get PDF bytes
        pdf_bytes = buffer.getvalue()
        buffer.close()

        # Convert to base64 for sending to frontend
        pdf_base64 = base64.b64encode(pdf_bytes).decode('utf-8')

        return {
            'status': 'success',
            'message': f'PDF oluşturuldu - {len(data)} alan',
            'data': {
                'pdf_base64': pdf_base64,
                'filename': f'{table_name}_{row_id}.pdf',
                'download_ready': True
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'PDF oluşturma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


# ============================================================================
# UNIVERSAL FUNCTIONS (Tüm Tablolarda Çalışır)
# ============================================================================

def universal_update(row_id, request_data, db_alias='default'):
    """
    Universal Update - Herhangi bir tabloda herhangi bir alanı günceller

    Parameters in request_data['params']:
        - field: Güncellenecek alan adı (required)
        - value: Yeni değer (required)

    Example:
        params = {
            'field': 'status',
            'value': 'approved'
        }
    """
    try:
        table_name = request_data.get('table_name')
        params = request_data.get('params', {})

        field = params.get('field')
        value = params.get('value')

        if not field:
            return {
                'status': 'error',
                'message': 'Alan adı (field) belirtilmeli'
            }

        # Build update query
        with connections[db_alias].cursor() as cursor:
            query = f"UPDATE {table_name} SET {field} = %s WHERE id = %s"
            cursor.execute(query, [value, row_id])

        return {
            'status': 'success',
            'message': f'{field} başarıyla güncellendi',
            'data': {
                'row_id': row_id,
                'field': field,
                'new_value': value
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Güncelleme hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_delete(row_id, request_data, db_alias='default'):
    """
    Universal Delete - Herhangi bir tablodan satır siler

    UYARI: Bu işlem GERİ ALINAMAZ!
    Soft delete için universal_archive kullanın.
    """
    try:
        table_name = request_data.get('table_name')

        # Get row info before deleting (for confirmation message)
        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Delete the row
        with connections[db_alias].cursor() as cursor:
            cursor.execute(f"DELETE FROM {table_name} WHERE id = %s", [row_id])

            if cursor.rowcount == 0:
                return {
                    'status': 'error',
                    'message': 'Kayıt bulunamadı veya zaten silinmiş'
                }

        return {
            'status': 'success',
            'message': f'{table_meta.display_name} kaydı silindi (ID: {row_id})',
            'data': {'row_id': row_id}
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Silme hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_archive(row_id, request_data, db_alias='default'):
    """
    Universal Archive - Satırı arşivler (soft delete)

    Tabloda 'is_archived' veya 'archived' kolonu olmalı.
    """
    try:
        table_name = request_data.get('table_name')

        # Try both common archive column names
        with connections[db_alias].cursor() as cursor:
            # First, check which column exists
            cursor.execute(f"PRAGMA table_info({table_name})")
            columns = [row[1] for row in cursor.fetchall()]

            archive_column = None
            if 'is_archived' in columns:
                archive_column = 'is_archived'
            elif 'archived' in columns:
                archive_column = 'archived'
            else:
                return {
                    'status': 'error',
                    'message': 'Bu tabloda arşivleme kolonu bulunamadı (is_archived veya archived)'
                }

            # Archive the row
            cursor.execute(
                f"UPDATE {table_name} SET {archive_column} = 1 WHERE id = %s",
                [row_id]
            )

        return {
            'status': 'success',
            'message': f'Kayıt arşivlendi (ID: {row_id})',
            'data': {'row_id': row_id}
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Arşivleme hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_email(row_id, request_data, db_alias='default'):
    """
    Universal Email - Herhangi bir tablodaki kayıt için email gönderir

    Parameters in request_data['params']:
        - email_field: Email adresinin bulunduğu alan (default: 'email')
        - subject: Email konusu (opsiyonel)
        - template: Email template (opsiyonel)

    Email kolonu yoksa params'tan alır.
    """
    try:
        table_name = request_data.get('table_name')
        params = request_data.get('params', {})
        email_field = params.get('email_field', 'email')
        subject = params.get('subject', 'Bildirim')

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get row data
        with connections[db_alias].cursor() as cursor:
            # Check if email field exists
            cursor.execute(f"PRAGMA table_info({table_name})")
            columns = [row[1] for row in cursor.fetchall()]

            if email_field not in columns:
                # Email field doesn't exist, check params
                email_address = params.get('email')
                if not email_address:
                    return {
                        'status': 'error',
                        'message': f'Email alanı bulunamadı. Lütfen params.email veya params.email_field belirtin'
                    }
            else:
                # Get email from database
                cursor.execute(
                    f"SELECT {email_field} FROM {table_name} WHERE id = %s",
                    [row_id]
                )
                row = cursor.fetchone()
                if not row or not row[0]:
                    return {
                        'status': 'error',
                        'message': 'Email adresi bulunamadı veya boş'
                    }
                email_address = row[0]

        # TODO: Gerçek email gönderme (Django mail sistemi)
        # from django.core.mail import send_mail
        # send_mail(
        #     subject=subject,
        #     message=f'{table_meta.display_name} kaydı hakkında bildirim',
        #     from_email='noreply@example.com',
        #     recipient_list=[email_address],
        # )

        return {
            'status': 'success',
            'message': f'Email gönderildi: {email_address}',
            'data': {
                'email': email_address,
                'subject': subject,
                'row_id': row_id
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Email gönderme hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def genel_pdf_export(row_id, request_data, db_alias='default'):
    """
    Genel PDF Export - Tüm sayfayı PDF olarak export eder
    """
    from io import BytesIO
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch
    import base64
    from datetime import datetime

    try:
        table_name = request_data.get('table_name')
        filters = request_data.get('filters', {})

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            return {
                'status': 'error',
                'message': 'Görünür kolon bulunamadı'
            }

        column_names = [col.column_name for col in visible_columns]
        headers = [col.display_name for col in visible_columns]

        # Build query with filters
        with connections[db_alias].cursor() as cursor:
            select_clause = ', '.join(column_names)
            where_clauses = []
            params = []

            if filters:
                for col_name, filter_value in filters.items():
                    if filter_value:
                        where_clauses.append(f"{col_name} LIKE %s")
                        params.append(f'%{filter_value}%')

            where_sql = ' AND '.join(where_clauses) if where_clauses else '1=1'
            query = f"SELECT {select_clause} FROM {table_name} WHERE {where_sql}"
            cursor.execute(query, params)
            rows = cursor.fetchall()

        # Create PDF in landscape mode
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            rightMargin=30,
            leftMargin=30,
            topMargin=30,
            bottomMargin=18,
        )

        elements = []
        styles = getSampleStyleSheet()

        # Title
        title_text = f"{table_meta.display_name} - Tam Rapor"
        title = Paragraph(title_text, styles['Heading1'])
        elements.append(title)
        elements.append(Spacer(1, 12))

        # Info
        date_text = f"Oluşturulma: {datetime.now().strftime('%d.%m.%Y %H:%M')} | Toplam Kayıt: {len(rows)}"
        date_para = Paragraph(date_text, styles['Normal'])
        elements.append(date_para)
        elements.append(Spacer(1, 20))

        # Table data
        data = [headers]  # Header row
        for row in rows:
            formatted_row = []
            for idx, value in enumerate(row):
                col = visible_columns[idx]
                if value is None or value == '':
                    formatted_val = '-'
                elif col.data_type == 'date':
                    try:
                        formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y')
                    except:
                        formatted_val = str(value)
                elif col.data_type == 'datetime':
                    try:
                        formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y %H:%M')
                    except:
                        formatted_val = str(value)
                elif col.data_type == 'boolean':
                    formatted_val = 'Evet' if value else 'Hayır'
                else:
                    formatted_val = str(value)[:30]  # Limit length for table
                formatted_row.append(formatted_val)
            data.append(formatted_row)

        # Create table
        col_widths = [1.5*inch] * min(len(headers), 5)  # Adjust for landscape
        t = Table(data, colWidths=col_widths, repeatRows=1)

        # Style
        table_style = TableStyle([
            # Header row
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4A90E2')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),

            # Data rows
            ('BACKGROUND', (0, 1), (-1, -1), colors.white),
            ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 8),

            # Grid
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),

            # Alternating row colors
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F5F5F5')]),
        ])

        t.setStyle(table_style)
        elements.append(t)

        # Build PDF
        doc.build(elements)

        # Get PDF bytes
        pdf_bytes = buffer.getvalue()
        buffer.close()

        # Convert to base64
        pdf_base64 = base64.b64encode(pdf_bytes).decode('utf-8')

        return {
            'status': 'success',
            'message': f'PDF oluşturuldu - {len(rows)} kayıt',
            'data': {
                'pdf_base64': pdf_base64,
                'filename': f'{table_name}_export_{datetime.now().strftime("%Y%m%d_%H%M%S")}.pdf',
                'download_ready': True
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'PDF oluşturma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def genel_excel_export(row_id, request_data, db_alias='default'):
    """
    Genel Excel Export - Tüm sayfayı Excel olarak export eder
    """
    from io import BytesIO
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    import base64
    from datetime import datetime

    try:
        table_name = request_data.get('table_name')
        filters = request_data.get('filters', {})

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            return {
                'status': 'error',
                'message': 'Görünür kolon bulunamadı'
            }

        column_names = [col.column_name for col in visible_columns]
        headers = [col.display_name for col in visible_columns]

        # Build query with filters
        with connections[db_alias].cursor() as cursor:
            select_clause = ', '.join(column_names)
            where_clauses = []
            params = []

            if filters:
                for col_name, filter_value in filters.items():
                    if filter_value:
                        where_clauses.append(f"{col_name} LIKE %s")
                        params.append(f'%{filter_value}%')

            where_sql = ' AND '.join(where_clauses) if where_clauses else '1=1'
            query = f"SELECT {select_clause} FROM {table_name} WHERE {where_sql}"
            cursor.execute(query, params)
            rows = cursor.fetchall()

        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = table_meta.display_name[:31]

        # Styles
        header_fill = PatternFill(start_color='4A90E2', end_color='4A90E2', fill_type='solid')
        header_font = Font(bold=True, color='FFFFFF', size=11)
        header_alignment = Alignment(horizontal='center', vertical='center')
        border_style = Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        )

        # Title row
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
        title_cell = ws.cell(row=1, column=1)
        title_cell.value = f"{table_meta.display_name} - Tam Rapor"
        title_cell.font = Font(bold=True, size=14)
        title_cell.alignment = Alignment(horizontal='center')

        # Date row
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(headers))
        date_cell = ws.cell(row=2, column=1)
        date_cell.value = f"Oluşturulma: {datetime.now().strftime('%d.%m.%Y %H:%M')} | Toplam Kayıt: {len(rows)}"
        date_cell.alignment = Alignment(horizontal='center')

        # Header row (row 4)
        for col_idx, header in enumerate(headers, start=1):
            cell = ws.cell(row=4, column=col_idx, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = header_alignment
            cell.border = border_style

        # Data rows (starting from row 5)
        for row_idx, row_data in enumerate(rows, start=5):
            for col_idx, value in enumerate(row_data, start=1):
                col = visible_columns[col_idx - 1]

                # Format value
                if value is None or value == '':
                    formatted_val = '-'
                elif col.data_type == 'date':
                    try:
                        formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y')
                    except:
                        formatted_val = str(value)
                elif col.data_type == 'datetime':
                    try:
                        formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y %H:%M')
                    except:
                        formatted_val = str(value)
                elif col.data_type == 'boolean':
                    formatted_val = 'Evet' if value else 'Hayır'
                else:
                    formatted_val = str(value)

                cell = ws.cell(row=row_idx, column=col_idx, value=formatted_val)
                cell.border = border_style
                cell.alignment = Alignment(horizontal='left', vertical='center')

        # Auto-adjust column widths
        for col_idx in range(1, len(headers) + 1):
            ws.column_dimensions[chr(64 + col_idx)].width = 20

        # Save to buffer
        buffer = BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        # Convert to base64
        excel_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')

        return {
            'status': 'success',
            'message': f'Excel oluşturuldu - {len(rows)} kayıt',
            'data': {
                'excel_base64': excel_base64,
                'filename': f'{table_name}_export_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx',
                'download_ready': True
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Excel oluşturma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_excel(row_id, request_data, db_alias='default'):
    """
    Universal Excel - Tek satır için Excel oluşturur
    """
    from io import BytesIO
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    import base64
    from datetime import datetime

    try:
        table_name = request_data.get('table_name')

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get visible columns
        visible_columns = table_meta.columns.filter(
            is_visible_in_table=True
        ).order_by('order')

        if not visible_columns:
            return {
                'status': 'error',
                'message': 'Görünür kolon bulunamadı'
            }

        column_names = [col.column_name for col in visible_columns]
        headers = [col.display_name for col in visible_columns]

        # Get row data
        with connections[db_alias].cursor() as cursor:
            select_clause = ', '.join(column_names)
            query = f"SELECT {select_clause} FROM {table_name} WHERE id = %s"
            cursor.execute(query, [row_id])
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': 'Kayıt bulunamadı'
                }

        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = table_meta.display_name[:31]

        # Styles
        header_fill = PatternFill(start_color='4A90E2', end_color='4A90E2', fill_type='solid')
        header_font = Font(bold=True, color='FFFFFF', size=12)
        header_alignment = Alignment(horizontal='center', vertical='center')
        border_style = Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        )

        # Title row
        ws.merge_cells('A1:B1')
        title_cell = ws['A1']
        title_cell.value = f"{table_meta.display_name} - Detay Rapor"
        title_cell.font = Font(bold=True, size=14)
        title_cell.alignment = Alignment(horizontal='center')

        # Date row
        ws.merge_cells('A2:B2')
        date_cell = ws['A2']
        date_cell.value = f"Oluşturulma: {datetime.now().strftime('%d.%m.%Y %H:%M')}"
        date_cell.alignment = Alignment(horizontal='center')

        # Data (starting from row 4)
        for idx, (header, value) in enumerate(zip(headers, row), start=4):
            col = visible_columns[idx - 4]

            # Field name cell
            field_cell = ws.cell(row=idx, column=1, value=header)
            field_cell.fill = header_fill
            field_cell.font = header_font
            field_cell.alignment = header_alignment
            field_cell.border = border_style

            # Format value
            if value is None or value == '':
                formatted_val = '-'
            elif col.data_type == 'date':
                try:
                    formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y')
                except:
                    formatted_val = str(value)
            elif col.data_type == 'datetime':
                try:
                    formatted_val = datetime.fromisoformat(str(value)).strftime('%d.%m.%Y %H:%M')
                except:
                    formatted_val = str(value)
            elif col.data_type == 'boolean':
                formatted_val = 'Evet' if value else 'Hayır'
            else:
                formatted_val = str(value)

            # Value cell
            value_cell = ws.cell(row=idx, column=2, value=formatted_val)
            value_cell.border = border_style
            value_cell.alignment = Alignment(horizontal='left', vertical='center')

        # Column widths
        ws.column_dimensions['A'].width = 25
        ws.column_dimensions['B'].width = 35

        # Save to buffer
        buffer = BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        # Convert to base64
        excel_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')

        return {
            'status': 'success',
            'message': f'Excel oluşturuldu',
            'data': {
                'excel_base64': excel_base64,
                'filename': f'{table_name}_{row_id}.xlsx',
                'download_ready': True
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Excel oluşturma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_copy_row(row_id, request_data, db_alias='default'):
    """
    Universal Copy Row - Satırı kopyalar (ID hariç)
    """
    try:
        table_name = request_data.get('table_name')

        from apps.metadata.models import TableMetadata
        table_meta = TableMetadata.objects.get(table_name=table_name)

        # Get all columns except id
        all_columns = table_meta.columns.exclude(column_name='id').order_by('order')
        column_names = [col.column_name for col in all_columns]

        if not column_names:
            return {
                'status': 'error',
                'message': 'Kopyalanacak kolon bulunamadı'
            }

        with connections[db_alias].cursor() as cursor:
            # Get row data
            select_clause = ', '.join(column_names)
            cursor.execute(
                f"SELECT {select_clause} FROM {table_name} WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': 'Kayıt bulunamadı'
                }

            # Insert copy
            placeholders = ', '.join(['%s'] * len(column_names))
            insert_query = f"INSERT INTO {table_name} ({select_clause}) VALUES ({placeholders})"
            cursor.execute(insert_query, row)

            # Get new ID
            new_id = cursor.lastrowid

        return {
            'status': 'success',
            'message': f'Kayıt kopyalandı (Yeni ID: {new_id})',
            'data': {
                'original_id': row_id,
                'new_id': new_id
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Kopyalama hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_toggle_status(row_id, request_data, db_alias='default'):
    """
    Universal Toggle Status - Status alanını toggle eder

    Parameters in request_data['params']:
        - status_field: Status alan adı (default: 'status')
        - active_value: Aktif değer (default: 'active')
        - inactive_value: Pasif değer (default: 'inactive')
    """
    try:
        table_name = request_data.get('table_name')
        params = request_data.get('params', {})
        status_field = params.get('status_field', 'status')
        active_value = params.get('active_value', 'active')
        inactive_value = params.get('inactive_value', 'inactive')

        with connections[db_alias].cursor() as cursor:
            # Get current status
            cursor.execute(
                f"SELECT {status_field} FROM {table_name} WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': 'Kayıt bulunamadı'
                }

            current_status = row[0]

            # Toggle status
            new_status = inactive_value if current_status == active_value else active_value

            cursor.execute(
                f"UPDATE {table_name} SET {status_field} = %s WHERE id = %s",
                [new_status, row_id]
            )

        return {
            'status': 'success',
            'message': f'Status değiştirildi: {current_status} → {new_status}',
            'data': {
                'row_id': row_id,
                'old_status': current_status,
                'new_status': new_status
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Status değiştirme hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_approve(row_id, request_data, db_alias='default'):
    """
    Universal Approve - Kaydı onaylar

    Status alanını 'approved' yapar ve onay bilgilerini kaydeder.
    """
    try:
        table_name = request_data.get('table_name')
        user = request_data.get('user')

        with connections[db_alias].cursor() as cursor:
            # Check which columns exist
            cursor.execute(f"PRAGMA table_info({table_name})")
            columns = [row[1] for row in cursor.fetchall()]

            # Build update query based on available columns
            updates = ["status = 'approved'"]

            if 'approved_at' in columns:
                updates.append("approved_at = datetime('now')")

            if 'approved_by' in columns and user:
                updates.append(f"approved_by = {user.id}")

            update_clause = ', '.join(updates)
            cursor.execute(
                f"UPDATE {table_name} SET {update_clause} WHERE id = %s",
                [row_id]
            )

        return {
            'status': 'success',
            'message': f'Kayıt onaylandı (ID: {row_id})',
            'data': {'row_id': row_id}
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Onaylama hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def universal_reject(row_id, request_data, db_alias='default'):
    """
    Universal Reject - Kaydı reddeder

    Parameters in request_data['params']:
        - reason: Red sebebi (opsiyonel)
    """
    try:
        table_name = request_data.get('table_name')
        user = request_data.get('user')
        params = request_data.get('params', {})
        reason = params.get('reason', 'Belirtilmedi')

        with connections[db_alias].cursor() as cursor:
            # Check which columns exist
            cursor.execute(f"PRAGMA table_info({table_name})")
            columns = [row[1] for row in cursor.fetchall()]

            # Build update query based on available columns
            updates = ["status = 'rejected'"]

            if 'rejected_at' in columns:
                updates.append("rejected_at = datetime('now')")

            if 'rejected_by' in columns and user:
                updates.append(f"rejected_by = {user.id}")

            if 'rejection_reason' in columns:
                updates.append(f"rejection_reason = '{reason}'")

            update_clause = ', '.join(updates)
            cursor.execute(
                f"UPDATE {table_name} SET {update_clause} WHERE id = %s",
                [row_id]
            )

        return {
            'status': 'success',
            'message': f'Kayıt reddedildi',
            'data': {
                'row_id': row_id,
                'reason': reason
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Red işlemi hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


# ============================================================================
# ESKI FONKSİYONLAR (Geriye Uyumluluk İçin)
# ============================================================================

def email_gonder(row_id, request_data, db_alias='default'):
    """
    Send email notification
    """
    try:
        email_address = request_data.get('params', {}).get('email')

        if not email_address:
            return {
                'status': 'error',
                'message': 'Email adresi gerekli'
            }

        # Get row data
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "SELECT invoice_no FROM invoices WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

        # Here you would use Django's email functionality
        # For now, we'll simulate sending
        # from django.core.mail import send_mail
        # send_mail(...)

        return {
            'status': 'success',
            'message': f'Email gönderildi: {email_address}',
            'data': {'email': email_address}
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Email gönderme hatası: {str(e)}'
        }


def toplu_onayla(row_id, request_data, db_alias='default'):
    """
    Bulk approve multiple records
    This is a bulk action, so row_id contains list of IDs
    """
    try:
        # row_id will be a list for bulk actions
        row_ids = row_id if isinstance(row_id, list) else [row_id]

        with connections[db_alias].cursor() as cursor:
            placeholders = ','.join(['%s'] * len(row_ids))
            cursor.execute(
                f"""
                UPDATE invoices
                SET status = 'approved', approved_at = NOW(), approved_by = %s
                WHERE id IN ({placeholders})
                """,
                [request_data['user'].id] + row_ids
            )

        return {
            'status': 'success',
            'message': f'{len(row_ids)} kayıt onaylandı',
            'data': {'count': len(row_ids)}
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Toplu onaylama hatası: {str(e)}'
        }


def get_available_functions():
    """
    Returns a list of all available functions in this module.
    Used by ActionDispatcher to validate function names.
    """
    import inspect

    functions = {}
    for name, obj in globals().items():
        if inspect.isfunction(obj) and not name.startswith('_'):
            functions[name] = {
                'name': name,
                'doc': obj.__doc__.strip() if obj.__doc__ else 'No description'
            }

    return functions

# ============================================================================
# CUSTOMERS (Müşteriler) Fonksiyonları
# ============================================================================

def activate_customer(row_id, request_data, db_alias='default'):
    """Müşteriyi aktifleştirir"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "UPDATE customers SET status = %s WHERE id = %s",
                ['active', row_id]
            )
        return {'status': 'success', 'message': f'Müşteri #{row_id} başarıyla aktifleştirildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'Müşteri aktifleştirilemedi: {str(e)}'}


def deactivate_customer(row_id, request_data, db_alias='default'):
    """Müşteriyi pasifleştirir"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "UPDATE customers SET status = %s WHERE id = %s",
                ['inactive', row_id]
            )
        return {'status': 'success', 'message': f'Müşteri #{row_id} pasifleştirildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'İşlem başarısız: {str(e)}'}


def send_customer_email(row_id, request_data, db_alias='default'):
    """Müşteriye e-posta gönderir"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute("SELECT company_name, email FROM customers WHERE id = %s", [row_id])
            row = cursor.fetchone()
        if not row:
            return {'status': 'error', 'message': 'Müşteri bulunamadı'}
        company_name, email = row
        return {'status': 'success', 'message': f'{company_name} firmasına ({email}) e-posta gönderildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'E-posta gönderilemedi: {str(e)}'}


# ============================================================================
# PRODUCTS (Ürünler) Fonksiyonları
# ============================================================================

def update_product_stock(row_id, request_data, db_alias='default'):
    """Ürün stok güncellemesi"""
    try:
        new_stock = request_data.get('params', {}).get('new_stock', 0)
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE products SET stock = %s WHERE id = %s", [new_stock, row_id])
        return {'status': 'success', 'message': f'Ürün #{row_id} stok güncellendi'}
    except Exception as e:
        return {'status': 'error', 'message': f'Stok güncellenemedi: {str(e)}'}


def apply_discount(row_id, request_data, db_alias='default'):
    """Ürüne indirim uygular"""
    try:
        discount_percent = request_data.get('params', {}).get('discount', 10)
        with connections[db_alias].cursor() as cursor:
            cursor.execute("SELECT price FROM products WHERE id = %s", [row_id])
            current_price = cursor.fetchone()[0]
            new_price = current_price * (1 - discount_percent / 100)
            cursor.execute("UPDATE products SET price = %s WHERE id = %s", [new_price, row_id])
        return {'status': 'success', 'message': f'%{discount_percent} indirim uygulandı'}
    except Exception as e:
        return {'status': 'error', 'message': f'İndirim uygulanamadı: {str(e)}'}


# ============================================================================
# ORDERS (Siparişler) Fonksiyonları
# ============================================================================

def approve_order(row_id, request_data, db_alias='default'):
    """Siparişi onaylar"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE orders SET status = %s WHERE id = %s", ['processing', row_id])
        return {'status': 'success', 'message': f'Sipariş #{row_id} onaylandı'}
    except Exception as e:
        return {'status': 'error', 'message': f'Sipariş onaylanamadı: {str(e)}'}


def ship_order(row_id, request_data, db_alias='default'):
    """Siparişi kargolar"""
    try:
        import random
        tracking_number = f'TRK{random.randint(100000, 999999)}'
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE orders SET status = %s WHERE id = %s", ['shipped', row_id])
        return {'status': 'success', 'message': f'Sipariş #{row_id} kargoya verildi. Takip: {tracking_number}'}
    except Exception as e:
        return {'status': 'error', 'message': f'Kargolama başarısız: {str(e)}'}


def cancel_order(row_id, request_data, db_alias='default'):
    """Siparişi iptal eder"""
    try:
        reason = request_data.get('params', {}).get('reason', 'Belirtilmedi')
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE orders SET status = %s WHERE id = %s", ['cancelled', row_id])
        return {'status': 'success', 'message': f'Sipariş #{row_id} iptal edildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'İptal işlemi başarısız: {str(e)}'}


# ============================================================================
# INVOICES (Faturalar) Fonksiyonları
# ============================================================================

def send_invoice(row_id, request_data, db_alias='default'):
    """Faturayı müşteriye gönderir"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE invoices SET status = %s WHERE id = %s", ['sent', row_id])
        return {'status': 'success', 'message': f'Fatura #{row_id} müşteriye gönderildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'Fatura gönderilemedi: {str(e)}'}


def mark_invoice_paid(row_id, request_data, db_alias='default'):
    """Faturayı ödendi olarak işaretler"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE invoices SET status = %s WHERE id = %s", ['paid', row_id])
        return {'status': 'success', 'message': f'Fatura #{row_id} ödendi olarak işaretlendi'}
    except Exception as e:
        return {'status': 'error', 'message': f'İşlem başarısız: {str(e)}'}


def download_invoice_pdf(row_id, request_data, db_alias='default'):
    """Fatura PDF'ini indirir"""
    try:
        pdf_filename = f'invoice_{row_id}.pdf'
        return {'status': 'success', 'message': 'PDF hazır', 'data': {'pdf_url': f'/pdfs/{pdf_filename}'}}
    except Exception as e:
        return {'status': 'error', 'message': f'PDF oluşturulamadı: {str(e)}'}


# ============================================================================
# EMPLOYEES (Çalışanlar) Fonksiyonları
# ============================================================================

def promote_employee(row_id, request_data, db_alias='default'):
    """Çalışanı terfi ettirir"""
    try:
        new_position = request_data.get('params', {}).get('new_position', 'Senior')
        salary_increase = request_data.get('params', {}).get('salary_increase', 5000)
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE employees SET position = %s, salary = salary + %s WHERE id = %s",
                         [new_position, salary_increase, row_id])
        return {'status': 'success', 'message': f'Çalışan #{row_id} terfi ettirildi'}
    except Exception as e:
        return {'status': 'error', 'message': f'Terfi işlemi başarısız: {str(e)}'}


def terminate_employee(row_id, request_data, db_alias='default'):
    """Çalışanı işten çıkarır"""
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute("UPDATE employees SET is_active = %s WHERE id = %s", [False, row_id])
        return {'status': 'success', 'message': f'Çalışan #{row_id} işten çıkarıldı'}
    except Exception as e:
        return {'status': 'error', 'message': f'İşlem başarısız: {str(e)}'}

# ============================================================================
# DIALOG FONKSİYONLARI - Dialog Açma Örnekleri
# ============================================================================

def dialog_open(row_id, request_data, db_alias='default'):
    """
    Dialog Aç - Genel amaçlı dialog açma fonksiyonu
    
    Bu fonksiyon backend'den frontend'e dialog açma komutu gönderir.
    Frontend bu response'u okuyup ilgili dialogu açar.
    
    Parameters in request_data['params']:
        - dialog_id: Açılacak dialog'un ID'si (required)
        - dialog_title: Dialog başlığı (opsiyonel)
        - initial_data: Dialog'a ön yüklenecek veri (opsiyonel)
    
    Kullanım:
        Buton oluşturken function_name olarak 'dialog_open' yazın.
        Dialog ID'sini button.dialog_id alanına yazın veya params ile gönderin.
    
    Örnek:
        Button oluştururken:
        - function_name: dialog_open
        - dialog_id: dialog_musteri_ekle
        - dialog_config: {fields: [...]}
        
        Buton tıklandığında otomatik olarak dialog açılır.
    """
    try:
        params = request_data.get('params', {})
        button = request_data.get('button', {})
        
        # Dialog ID'yi al (önce params'tan, yoksa button'dan)
        dialog_id = params.get('dialog_id') or button.get('dialog_id')
        
        if not dialog_id:
            return {
                'status': 'error',
                'message': 'Dialog ID belirtilmeli (params.dialog_id veya button.dialog_id)'
            }
        
        # Dialog başlığı
        dialog_title = params.get('dialog_title') or button.get('dialog_title') or 'Dialog'
        
        # Ön yüklenecek veri (varsa)
        initial_data = params.get('initial_data', {})
        
        # Row data ekle (eğer row_id varsa)
        if row_id:
            table_name = request_data.get('table_name')
            from apps.metadata.models import TableMetadata
            table_meta = TableMetadata.objects.get(table_name=table_name)
            
            # Get row data
            with connections[db_alias].cursor() as cursor:
                columns = table_meta.columns.all().order_by('order')
                column_names = [col.column_name for col in columns]
                select_clause = ', '.join(column_names)
                
                cursor.execute(
                    f"SELECT {select_clause} FROM {table_name} WHERE id = %s",
                    [row_id]
                )
                row = cursor.fetchone()
                
                if row:
                    row_data = {}
                    for idx, col in enumerate(columns):
                        row_data[col.column_name] = row[idx]
                    initial_data.update(row_data)
        
        return {
            'status': 'success',
            'message': 'Dialog açılıyor',
            'data': {
                'open_dialog': True,
                'dialog_id': dialog_id,
                'dialog_title': dialog_title,
                'initial_data': initial_data,
                'row_id': row_id
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Dialog açma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def musteri_ekle_dialog(row_id, request_data, db_alias='default'):
    """
    Müşteri Ekle Dialog - Örnek dialog açma fonksiyonu
    
    Bu fonksiyon müşteri ekleme dialogunu açar.
    Yeni müşteri eklemek için kullanılır.
    """
    return {
        'status': 'success',
        'message': 'Müşteri ekleme formu açılıyor',
        'data': {
            'open_dialog': True,
            'dialog_id': 'dialog_musteri_ekle',
            'dialog_title': 'Yeni Müşteri Ekle',
            'initial_data': {
                'status': 'active',
                'created_date': datetime.now().strftime('%Y-%m-%d')
            }
        }
    }


def fatura_duzenle_dialog(row_id, request_data, db_alias='default'):
    """
    Fatura Düzenle Dialog - Mevcut faturayı dialog'da düzenlemek için
    
    Bu fonksiyon fatura bilgilerini alıp dialog'da gösterir.
    Kullanıcı dialogda düzenleyip kaydedebilir.
    """
    try:
        table_name = request_data.get('table_name', 'invoices')
        
        # Get invoice data
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                """SELECT invoice_no, customer_name, amount, due_date, status 
                   FROM invoices WHERE id = %s""",
                [row_id]
            )
            row = cursor.fetchone()
            
            if not row:
                return {
                    'status': 'error',
                    'message': 'Fatura bulunamadı'
                }
            
            invoice_data = {
                'invoice_no': row[0],
                'customer_name': row[1],
                'amount': row[2],
                'due_date': row[3],
                'status': row[4]
            }
        
        return {
            'status': 'success',
            'message': 'Fatura düzenleme formu açılıyor',
            'data': {
                'open_dialog': True,
                'dialog_id': 'dialog_fatura_duzenle',
                'dialog_title': f'Fatura Düzenle - {invoice_data["invoice_no"]}',
                'initial_data': invoice_data,
                'row_id': row_id
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Dialog açma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def onay_dialog_ac(row_id, request_data, db_alias='default'):
    """
    Onay Dialog - Kullanıcıdan onay almak için dialog açar
    
    Önemli işlemler için kullanıcıdan ek onay veya bilgi almak için kullanılır.
    """
    try:
        table_name = request_data.get('table_name')
        
        return {
            'status': 'success',
            'message': 'Onay formu açılıyor',
            'data': {
                'open_dialog': True,
                'dialog_id': 'dialog_onay',
                'dialog_title': 'İşlemi Onaylayın',
                'initial_data': {
                    'row_id': row_id,
                    'table_name': table_name,
                    'action': 'approve',
                    'confirmation_required': True
                }
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Dialog açma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def toplu_islem_dialog(row_id, request_data, db_alias='default'):
    """
    Toplu İşlem Dialog - Birden fazla kayıt için işlem yapmak üzere dialog açar
    
    row_id bir liste olabilir (bulk action için)
    """
    try:
        # row_id bir liste mi kontrol et
        row_ids = row_id if isinstance(row_id, list) else [row_id]
        
        return {
            'status': 'success',
            'message': f'{len(row_ids)} kayıt için işlem formu açılıyor',
            'data': {
                'open_dialog': True,
                'dialog_id': 'dialog_toplu_islem',
                'dialog_title': f'Toplu İşlem ({len(row_ids)} kayıt)',
                'initial_data': {
                    'row_ids': row_ids,
                    'count': len(row_ids),
                    'action': 'bulk_update'
                }
            }
        }
    except Exception as e:
        import traceback
        return {
            'status': 'error',
            'message': f'Dialog açma hatası: {str(e)}',
            'data': {'traceback': traceback.format_exc()}
        }


def rapor_parametreleri_dialog(row_id, request_data, db_alias='default'):
    """
    Rapor Parametreleri Dialog - Rapor oluşturmak için parametreleri almak üzere dialog açar
    
    PDF/Excel export yapmadan önce kullanıcıdan tarih aralığı, filtreler vb. almak için
    """
    return {
        'status': 'success',
        'message': 'Rapor parametreleri formu açılıyor',
        'data': {
            'open_dialog': True,
            'dialog_id': 'dialog_rapor_parametreleri',
            'dialog_title': 'Rapor Oluştur',
            'initial_data': {
                'start_date': datetime.now().replace(day=1).strftime('%Y-%m-%d'),
                'end_date': datetime.now().strftime('%Y-%m-%d'),
                'format': 'pdf',
                'include_details': True
            }
        }
    }


# ===========================

# ===========================
# NOT: ENTEGRASYON FONKSİYONLARI
# ===========================
#
# Kolon entegrasyon fonksiyonları kolonentegrasyonlari.py dosyasına taşındı.
# Lütfen yeni entegrasyon fonksiyonlarını oraya ekleyin.
#
# Örnek:
#   - get_current_timestamp()
#   - calculate_discount_price()
#   - get_stock_quantity()
#   - search_products()
#   ve daha fazlası...
#
# Dosya yolu: /backend/kolonentegrasyonlari.py
#
# Bu dosya (ozelbutonolustur.py) SADECE buton fonksiyonları için kullanılır:
#   - pdf_olustur()
#   - excel_olustur()
#   - dialog_open()
#   - vs.
#

# ============================================================================
# SYSTEM FUNCTIONS - Automatically generated functions for built-in actions
# ============================================================================

def system_delete_record(row_id, request_data, db_alias='default'):
    """
    System function to delete a record by ID with support for hard/soft/snapshot delete.

    Args:
        row_id (int): The ID of the row to delete
        request_data (dict): Contains table_name, button info
        db_alias (str): Database alias to use

    Returns:
        dict: Response with status and message
    """
    try:
        from apps.metadata.models import ButtonMetadata, TableMetadata
        from django.db import connections
        from datetime import datetime
        import json

        table_name = request_data.get('table_name')
        button = request_data.get('button')

        if not table_name:
            return {
                'status': 'error',
                'message': 'Missing table_name in request'
            }

        # Get table metadata
        table = TableMetadata.objects.get(table_name=table_name)

        # Determine actual DB table name
        if button and button.data_table:
            actual_table = button.data_table
            if actual_table.shared_table_group:
                actual_db_table = actual_table.shared_table_group.shared_db_table_name
            else:
                actual_db_table = actual_table.table_name
        elif table.shared_table_group:
            actual_db_table = table.shared_table_group.shared_db_table_name
        else:
            actual_db_table = table.table_name

        # Get delete mode from button metadata (default: hard)
        delete_mode = button.delete_mode if button and hasattr(button, 'delete_mode') else 'hard'

        with connections[db_alias].cursor() as cursor:
            if delete_mode == 'soft':
                # SOFT DELETE: Update is_deleted flag
                # Check if is_deleted column exists
                cursor.execute(f"PRAGMA table_info({actual_db_table})")
                columns = [col[1] for col in cursor.fetchall()]

                if 'is_deleted' not in columns:
                    return {
                        'status': 'error',
                        'message': f'❌ Soft delete gerekli ancak {actual_db_table} tablosunda is_deleted kolonu yok'
                    }

                # Update deleted flags
                update_fields = ['is_deleted = 1']
                if 'deleted_at' in columns:
                    update_fields.append(f"deleted_at = '{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}'")
                if 'deleted_by' in columns:
                    user = request_data.get('user')
                    user_id = user.id if user and hasattr(user, 'id') else None
                    if user_id:
                        update_fields.append(f"deleted_by = {user_id}")

                query = f"UPDATE {actual_db_table} SET {', '.join(update_fields)} WHERE id = %s"
                cursor.execute(query, [row_id])
                message = f'✅ Kayıt soft delete yapıldı (ID: {row_id})'

            elif delete_mode == 'snapshot':
                # SNAPSHOT & DELETE: Copy record to snapshot table, then delete
                snapshot_table = button.snapshot_target_table if button and hasattr(button, 'snapshot_target_table') else None
                snapshot_columns = button.snapshot_columns if button and hasattr(button, 'snapshot_columns') else []

                if not snapshot_table:
                    return {
                        'status': 'error',
                        'message': '❌ Snapshot modu seçili ancak snapshot tablosu belirtilmemiş'
                    }

                # Get the record to snapshot
                if snapshot_columns and len(snapshot_columns) > 0:
                    columns_str = ', '.join(snapshot_columns)
                else:
                    # Get all columns
                    cursor.execute(f"PRAGMA table_info({actual_db_table})")
                    all_cols = [col[1] for col in cursor.fetchall()]
                    columns_str = ', '.join(all_cols)
                    snapshot_columns = all_cols

                # Fetch the record
                cursor.execute(f"SELECT {columns_str} FROM {actual_db_table} WHERE id = %s", [row_id])
                record = cursor.fetchone()

                if not record:
                    return {
                        'status': 'error',
                        'message': f'❌ Kayıt bulunamadı (ID: {row_id})'
                    }

                # Insert into snapshot table
                placeholders = ', '.join(['?' for _ in snapshot_columns])
                insert_query = f"INSERT INTO {snapshot_table} ({columns_str}, deleted_at) VALUES ({placeholders}, ?)"

                try:
                    cursor.execute(insert_query, list(record) + [datetime.now().strftime('%Y-%m-%d %H:%M:%S')])
                except Exception as e:
                    return {
                        'status': 'error',
                        'message': f'❌ Snapshot oluşturulamadı: {str(e)}'
                    }

                # Now delete the original record
                cursor.execute(f"DELETE FROM {actual_db_table} WHERE id = %s", [row_id])
                message = f'✅ Kayıt snapshot alındı ve silindi (ID: {row_id})'

            else:
                # HARD DELETE: Permanently delete record
                cursor.execute(f"DELETE FROM {actual_db_table} WHERE id = %s", [row_id])
                message = f'✅ Kayıt kalıcı olarak silindi (ID: {row_id})'

        connections[db_alias].commit()
        connections[db_alias].close()

        return {
            'status': 'success',
            'message': message
        }

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {
            'status': 'error',
            'message': f'❌ Silme hatası: {str(e)}'
        }


def system_confirm_dropdown(row_id, request_data, db_alias='default'):
    """
    System function to lock or unlock dropdown selection.
    This function is automatically called when a "Droplist Onaylama" button is clicked.

    Args:
        row_id (int): The ID of the row being updated
        request_data (dict): Contains params with droplist_data, table_name, button_name
        db_alias (str): Database alias to use

    Returns:
        dict: Response with status and message
    """
    try:
        from apps.metadata.models import ButtonMetadata, TableMetadata, ColumnMetadata, RowMetadata

        # DEBUG
        print(f"🔍 system_confirm_dropdown called:")
        print(f"   row_id: {row_id}")
        print(f"   request_data: {request_data}")
        print(f"   db_alias: {db_alias}")

        # Get button metadata to find target column and lock mode
        button_name = request_data.get('button_name')
        table_name = request_data.get('table_name')
        data_table_name = request_data.get('data_table_name', table_name)  # Use data_table if available

        if not button_name or not table_name:
            return {
                'status': 'error',
                'message': 'Missing button_name or table_name in request'
            }

        # Get button to find target column and lock mode
        button = ButtonMetadata.objects.get(button_name=button_name)
        # Use new field if available, fallback to old field for backward compatibility
        target_column = button.dropdown_target_column or button.target_column
        lock_mode = button.droplist_lock_mode or 'lock'  # Default to 'lock' if not set

        if not target_column:
            return {
                'status': 'error',
                'message': 'Dropdown target column not configured for this button'
            }

        # Get or create row metadata
        row_metadata, _ = RowMetadata.objects.get_or_create(
            table_name=table_name,
            row_id=row_id,
            defaults={'metadata': {}}
        )

        # Initialize confirmed_droplists if not exists
        if 'confirmed_droplists' not in row_metadata.metadata:
            row_metadata.metadata['confirmed_droplists'] = {}

        # Handle UNLOCK mode
        if lock_mode == 'unlock':
            # Remove the confirmed state from metadata
            if target_column in row_metadata.metadata['confirmed_droplists']:
                del row_metadata.metadata['confirmed_droplists'][target_column]
                row_metadata.save()

            # IMPORTANT: Also clear the value from the database
            # Get table metadata to find actual table name
            from apps.metadata.models import SharedTableGroup
            table = TableMetadata.objects.get(table_name=table_name)

            # Check if button has a data_table specified (for child tables)
            if button.data_table:
                target_table = button.data_table
                print(f"🔄 Button has data_table specified: {target_table.table_name}")

                # Check if data_table is a shared table
                if target_table.shared_table_group_id:
                    shared_group = SharedTableGroup.objects.get(id=target_table.shared_table_group_id)
                    actual_table_name = shared_group.shared_db_table_name
                    print(f"🔗 Using shared table from data_table: {actual_table_name}")
                else:
                    actual_table_name = target_table.table_name
                    print(f"📊 Using data_table: {actual_table_name}")
            # Check if this is a merged/shared table
            elif table.shared_table_group_id:
                # Get the actual shared database table
                shared_group = SharedTableGroup.objects.get(id=table.shared_table_group_id)
                actual_table_name = shared_group.shared_db_table_name
                print(f"🔗 Using shared table: {actual_table_name} (merged from {table_name})")
            else:
                # Use the table itself
                actual_table_name = table.table_name
                print(f"📊 Using direct table: {actual_table_name}")

            print(f"🔓 UNLOCKING - Clearing database value:")
            print(f"   Table: {actual_table_name}")
            print(f"   Column: {target_column}")
            print(f"   Row ID: {row_id}")

            # Clear the database column value (set to NULL)
            connection = connections[db_alias]
            with connection.cursor() as cursor:
                sql = f"UPDATE {actual_table_name} SET {target_column} = NULL WHERE id = %s"
                print(f"🔍 SQL: {sql}")
                cursor.execute(sql, [row_id])
                affected_rows = cursor.rowcount
                print(f"🔍 Affected rows: {affected_rows}")

            # Commit the transaction
            connection.commit()
            print(f"✅ Database value cleared: {actual_table_name}.{target_column} = NULL")

            return {
                'status': 'success',
                'message': f'🔓 Kilit açıldı ve veri silindi: {target_column}',
                'data': {
                    'row_id': row_id,
                    'column': target_column,
                    'unlocked': True,
                    'value_cleared': True
                }
            }

        # Handle LOCK mode (default)
        # Get droplist data from params
        params = request_data.get('params', {})
        droplist_data = params.get('droplist_data', {})

        if not droplist_data:
            return {
                'status': 'error',
                'message': 'No droplist selection found'
            }

        # Get the selected value for the target column
        selected_value = droplist_data.get(target_column)

        if not selected_value:
            return {
                'status': 'error',
                'message': f'No selection found for column {target_column}'
            }

        # Get table metadata to find actual table name
        # Priority: 1) button.data_table (for child tables)
        #           2) shared_table_group
        #           3) table itself
        from apps.metadata.models import SharedTableGroup
        table = TableMetadata.objects.get(table_name=table_name)

        # Check if button has a data_table specified (for child tables)
        if button.data_table:
            target_table = button.data_table
            print(f"🔄 Button has data_table specified: {target_table.table_name}")

            # Check if data_table is a shared table
            if target_table.shared_table_group_id:
                shared_group = SharedTableGroup.objects.get(id=target_table.shared_table_group_id)
                actual_table_name = shared_group.shared_db_table_name
                print(f"🔗 Using shared table from data_table: {actual_table_name}")
            else:
                actual_table_name = target_table.table_name
                print(f"📊 Using data_table: {actual_table_name}")
        # Check if this is a merged/shared table
        elif table.shared_table_group_id:
            # Get the actual shared database table
            shared_group = SharedTableGroup.objects.get(id=table.shared_table_group_id)
            actual_table_name = shared_group.shared_db_table_name
            print(f"🔗 Using shared table: {actual_table_name} (merged from {table_name})")
        else:
            # Use the table itself
            actual_table_name = table.table_name
            print(f"📊 Using direct table: {actual_table_name}")

        print(f"🔍 About to update database:")
        print(f"   Table: {actual_table_name}")
        print(f"   Column: {target_column}")
        print(f"   Value: {selected_value}")
        print(f"   Row ID: {row_id}")

        # Update the database
        connection = connections[db_alias]
        with connection.cursor() as cursor:
            sql = f"UPDATE {actual_table_name} SET {target_column} = %s WHERE id = %s"
            print(f"🔍 SQL: {sql}")
            print(f"🔍 Params: {[selected_value, row_id]}")

            cursor.execute(sql, [selected_value, row_id])
            affected_rows = cursor.rowcount
            print(f"🔍 Affected rows: {affected_rows}")

        # Commit the transaction
        connection.commit()
        print(f"✅ Transaction committed")

        # Save confirmed state with the actual value to RowMetadata
        row_metadata.metadata['confirmed_droplists'][target_column] = selected_value
        row_metadata.save()

        print(f"✅ Database updated: {actual_table_name}.{target_column} = {selected_value}")
        print(f"✅ RowMetadata saved: confirmed_droplists[{target_column}] = {selected_value}")

        return {
            'status': 'success',
            'message': f'🔒 Seçim kilitlendi: {selected_value}',
            'data': {
                'row_id': row_id,
                'column': target_column,
                'value': selected_value,
                'locked': True
            }
        }

    except Exception as e:
        return {
            'status': 'error',
            'message': f'❌ Droplist işlem hatası: {str(e)}'
        }


def system_change_status(row_id, request_data, db_alias='default'):
    """
    System function to change status forward or backward.
    This function is automatically called when a "Statü Değiştir" button is clicked.
    
    Args:
        row_id (int): The ID of the row being updated
        request_data (dict): Contains table_name, button_name
        db_alias (str): Database alias to use
    
    Returns:
        dict: Response with status and message
    """
    try:
        from apps.metadata.models import ButtonMetadata, TableMetadata, ColumnMetadata

        # Get button metadata to find target column and direction
        button_name = request_data.get('button_name')
        table_name = request_data.get('table_name')
        data_table_name = request_data.get('data_table_name', table_name)  # Use data_table if available

        if not button_name or not table_name:
            return {
                'status': 'error',
                'message': 'Missing button_name or table_name in request'
            }

        # Get button to find target column and target status
        button = ButtonMetadata.objects.get(button_name=button_name)
        # Use new field if available, fallback to old field for backward compatibility
        target_column = button.status_target_column or button.target_column
        target_status = button.target_status

        if not target_column:
            return {
                'status': 'error',
                'message': 'Status target column not configured for this button'
            }

        if not target_status:
            return {
                'status': 'error',
                'message': 'Target status not configured for this button'
            }

        # Get column metadata to validate it's a status column - USE DATA_TABLE_NAME!
        column = ColumnMetadata.objects.get(
            table__table_name=data_table_name,
            column_name=target_column
        )

        if not column.is_status_column or not column.status_options:
            return {
                'status': 'error',
                'message': f'Column {target_column} is not a status column or has no status options'
            }

        # Validate that target_status is in status_options
        status_options = column.status_options
        status_labels = [opt['label'] for opt in status_options]

        if target_status not in status_labels:
            return {
                'status': 'error',
                'message': f'Target status "{target_status}" is not valid. Available: {", ".join(status_labels)}'
            }

        # Get current status value from database
        # Priority: 1) button.data_table (for child tables)
        #           2) shared_table_group
        #           3) table itself
        from apps.metadata.models import SharedTableGroup
        table = TableMetadata.objects.get(table_name=table_name)

        # Check if button has a data_table specified (for child tables)
        if button.data_table:
            target_table = button.data_table
            # Check if data_table is a shared table
            if target_table.shared_table_group_id:
                shared_group = SharedTableGroup.objects.get(id=target_table.shared_table_group_id)
                actual_table_name = shared_group.shared_db_table_name
            else:
                actual_table_name = target_table.table_name
        # Check if this is a merged/shared table
        elif table.shared_table_group_id:
            shared_group = SharedTableGroup.objects.get(id=table.shared_table_group_id)
            actual_table_name = shared_group.shared_db_table_name
        else:
            actual_table_name = table.table_name

        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                f"SELECT {target_column} FROM {actual_table_name} WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': f'Row with id {row_id} not found'
                }

            current_status = row[0]

        # Use target_status directly (no direction logic needed)
        new_status = target_status

        # Update the database
        connection = connections[db_alias]
        with connection.cursor() as cursor:
            cursor.execute(
                f"""
                UPDATE {actual_table_name}
                SET {target_column} = %s
                WHERE id = %s
                """,
                [new_status, row_id]
            )

        # Commit the transaction
        connection.commit()

        return {
            'status': 'success',
            'message': f'✅ Statü değiştirildi: {current_status} → {new_status}',
            'data': {
                'row_id': row_id,
                'column': target_column,
                'old_status': current_status,
                'new_status': new_status
            }
        }
        
    except Exception as e:
        return {
            'status': 'error',
            'message': f'❌ Statü değiştirme hatası: {str(e)}'
        }


def system_open_dialog(row_id, request_data, _db_alias='default'):
    """
    System function to open a dialog.
    This function is automatically called when a "Dialog Ekranı Aç" button is clicked.

    Args:
        row_id (int): The ID of the row
        request_data (dict): Contains table_name, button_name
        _db_alias (str): Database alias to use (reserved for future use)

    Returns:
        dict: Response with status, message, and dialog configuration
    """
    try:
        from apps.metadata.models import ButtonMetadata
        
        button_name = request_data.get('button_name')
        
        if not button_name:
            return {
                'status': 'error',
                'message': 'Missing button_name in request'
            }
        
        button = ButtonMetadata.objects.get(button_name=button_name)
        
        return {
            'status': 'success',
            'message': 'Dialog opening',
            'data': {
                'open_dialog': True,
                'dialog_id': button.dialog_id,
                'dialog_title': button.dialog_title,
                'row_id': row_id
            }
        }
        
    except Exception as e:
        return {
            'status': 'error',
            'message': f'❌ Dialog açma hatası: {str(e)}'
        }


def system_save_dialog(row_id, request_data, db_alias='default'):
    """
    System function for dialog Save button.
    This is a placeholder - the actual save logic is handled by the dialog form submission.
    This function allows the Save button to have secondary actions via button_action_types.

    Args:
        row_id (int): The ID of the saved/created row
        request_data (dict): Contains form data and column mappings
        db_alias (str): Database alias to use

    Returns:
        dict: Response with status and message
    """
    return {
        'status': 'success',
        'message': '✅ Kayıt başarıyla tamamlandı',
        'data': {
            'row_id': row_id
        }
    }


def system_cancel_dialog(row_id, request_data, db_alias='default'):
    """
    System function for dialog Cancel button.
    Simply closes the dialog without saving.

    Args:
        row_id (int): The ID of the row (unused)
        request_data (dict): Request data (unused)
        db_alias (str): Database alias to use (unused)

    Returns:
        dict: Response with status and message
    """
    return {
        'status': 'success',
        'message': 'İptal edildi',
        'data': {
            'close_dialog': True
        }
    }


def system_open_pdf(row_id, request_data, db_alias='default'):
    """
    System function to open a PDF file.

    Finds the PDF file based on the field configuration and opens it
    using the system's default PDF viewer.

    Args:
        row_id (int): The ID of the record
        request_data (dict): Contains:
            - button: ButtonMetadata object with pdf_field_name
            - table_name: Name of the table (or data_table_name)
        db_alias (str): Database alias to use

    Returns:
        dict: Response with status, message, and file path
    """
    import os
    import subprocess
    import platform
    from django.db import connections
    from apps.metadata.models import TableMetadata

    try:
        # Get button metadata
        button = request_data.get('button')
        if not button:
            return {
                'status': 'error',
                'message': '❌ Buton bilgisi bulunamadı'
            }

        # Get PDF configuration from button
        pdf_column = button.pdf_column_name
        pdf_folder = button.pdf_folder_path

        if not pdf_column or not pdf_folder:
            return {
                'status': 'error',
                'message': '❌ PDF yapılandırması eksik. Butonu düzenleyip PDF kolonu ve klasör yolunu belirtin.'
            }

        # Get table name
        data_table_name = request_data.get('data_table_name')
        table_name = request_data.get('table_name')

        # Determine actual DB table name
        # 1. Use data_table_name if provided (from button.data_table)
        if data_table_name:
            actual_table_name = data_table_name
        # 2. Try to find button with data_table for this table
        elif table_name:
            try:
                from apps.metadata.models import ButtonMetadata

                table = TableMetadata.objects.get(table_name=table_name)

                # Check if any button for this table has a data_table
                button_with_data_table = ButtonMetadata.objects.filter(
                    table=table,
                    data_table__isnull=False
                ).first()

                if button_with_data_table and button_with_data_table.data_table:
                    actual_table_name = button_with_data_table.data_table.table_name
                elif table.shared_table_group:
                    actual_table_name = table.shared_table_group.shared_db_table_name
                else:
                    actual_table_name = table.table_name
            except TableMetadata.DoesNotExist:
                return {
                    'status': 'error',
                    'message': '❌ Tablo metadata bulunamadı'
                }
        else:
            return {
                'status': 'error',
                'message': '❌ Tablo adı bulunamadı'
            }

        # Get the filename from the database
        connection = connections[db_alias]
        with connection.cursor() as cursor:
            sql = f"SELECT {pdf_column} FROM {actual_table_name} WHERE id = %s"
            cursor.execute(sql, [row_id])
            result = cursor.fetchone()

        if not result or not result[0]:
            return {
                'status': 'error',
                'message': f'❌ PDF dosya adı bulunamadı (Kolon: {pdf_column})'
            }

        filename = result[0]

        # Construct full file path
        file_path = os.path.join(pdf_folder, filename)

        # Check if file exists
        if not os.path.exists(file_path):
            return {
                'status': 'error',
                'message': f'❌ PDF dosyası bulunamadı: {file_path}'
            }

        # Read PDF file and send it as base64 to open in browser tab
        try:
            import base64

            with open(file_path, 'rb') as pdf_file:
                pdf_data = pdf_file.read()
                pdf_base64 = base64.b64encode(pdf_data).decode('utf-8')

            return {
                'status': 'success',
                'message': f'✅ PDF açılıyor: {filename}',
                'data': {
                    'pdf_base64': pdf_base64,
                    'filename': filename,
                    'file_path': file_path
                }
            }

        except Exception as e:
            return {
                'status': 'error',
                'message': f'❌ PDF okuma hatası: {str(e)}'
            }

    except Exception as e:
        return {
            'status': 'error',
            'message': f'❌ Hata: {str(e)}'
        }


def system_upload_pdf(row_id, request_data, db_alias='default'):
    """
    System function to handle PDF file uploads with custom filename generation.

    Generates filename based on record ID and specified form field values.
    Filename format: {record_id}{field1_value}{field2_value}.pdf

    Args:
        row_id (int): The ID of the record
        request_data (dict): Contains:
            - pdf_file: The uploaded file object
            - field_id: The ID of the FieldMetadata with PDF configuration
            - table_name: Name of the table
            - form_values: Dict of form field values
        db_alias (str): Database alias to use

    Returns:
        dict: Response with status, message, and filename
    """
    import os
    import re
    from django.db import connections
    from apps.metadata.models import FieldMetadata, TableMetadata

    try:
        from apps.metadata.models import ButtonMetadata

        # Get parameters
        pdf_file = request_data.get('pdf_file')
        field_id = request_data.get('field_id')
        table_name = request_data.get('table_name')
        button_id = request_data.get('button_id')
        form_values = request_data.get('form_values', {})

        # Get data_table_name from button if button_id provided
        data_table_name = None
        if button_id:
            try:
                button = ButtonMetadata.objects.get(id=button_id)
                if button.data_table:
                    data_table_name = button.data_table.table_name
                    print(f"📊 Found data_table from button: {data_table_name}")
            except ButtonMetadata.DoesNotExist:
                pass

        if not pdf_file:
            return {
                'status': 'error',
                'message': '❌ PDF dosyası bulunamadı'
            }

        if not field_id:
            return {
                'status': 'error',
                'message': '❌ Alan ID bulunamadı'
            }

        # Get field metadata
        try:
            field = FieldMetadata.objects.get(id=field_id)
        except FieldMetadata.DoesNotExist:
            return {
                'status': 'error',
                'message': '❌ Alan metadata bulunamadı'
            }

        # Check if PDF configuration exists
        if not field.pdf_storage_path:
            return {
                'status': 'error',
                'message': '❌ PDF klasör yolu yapılandırılmamış'
            }

        # Get filename fields configuration
        filename_fields = field.pdf_filename_fields or []

        # Build filename parts
        filename_parts = [str(row_id)]  # Start with record ID

        # Add values from specified fields
        for field_name in filename_fields:
            value = form_values.get(field_name, '')
            if value:
                # Clean special characters and Turkish characters
                cleaned_value = str(value)
                cleaned_value = cleaned_value.replace('ğ', 'g').replace('Ğ', 'G')
                cleaned_value = cleaned_value.replace('ü', 'u').replace('Ü', 'U')
                cleaned_value = cleaned_value.replace('ş', 's').replace('Ş', 'S')
                cleaned_value = cleaned_value.replace('ı', 'i').replace('İ', 'I')
                cleaned_value = cleaned_value.replace('ö', 'o').replace('Ö', 'O')
                cleaned_value = cleaned_value.replace('ç', 'c').replace('Ç', 'C')
                # Remove all non-alphanumeric characters
                cleaned_value = re.sub(r'[^a-zA-Z0-9]', '', cleaned_value)
                filename_parts.append(cleaned_value)

        # Generate final filename
        filename = ''.join(filename_parts) + '.pdf'

        # Ensure storage path exists
        storage_path = field.pdf_storage_path
        os.makedirs(storage_path, exist_ok=True)

        # Full file path
        file_path = os.path.join(storage_path, filename)

        # Save the file
        with open(file_path, 'wb+') as destination:
            for chunk in pdf_file.chunks():
                destination.write(chunk)

        # Update the target column with just the filename
        if field.target_column:
            try:
                # Determine actual DB table name
                # 1. Use data_table_name if provided (from button.data_table)
                if data_table_name:
                    actual_table_name = data_table_name
                    print(f"   Using data_table from button: {actual_table_name}")
                # 2. Try to find button with data_table for this table
                elif table_name:
                    table = TableMetadata.objects.get(table_name=table_name)

                    # Check if any button for this table has a data_table
                    from apps.metadata.models import ButtonMetadata
                    button_with_data_table = ButtonMetadata.objects.filter(
                        table=table,
                        data_table__isnull=False
                    ).first()

                    if button_with_data_table and button_with_data_table.data_table:
                        actual_table_name = button_with_data_table.data_table.table_name
                        print(f"   Using data_table from button (auto-found): {actual_table_name}")
                    elif table.shared_table_group:
                        actual_table_name = table.shared_table_group.shared_db_table_name
                        print(f"   Using shared table: {actual_table_name}")
                    else:
                        actual_table_name = table.table_name
                        print(f"   Using regular table: {actual_table_name}")
                else:
                    return {
                        'status': 'error',
                        'message': '❌ Tablo adı bulunamadı'
                    }

                print(f"\n📝 UPDATING DATABASE:")
                print(f"   Table: {actual_table_name}")
                print(f"   Column: {field.target_column}")
                print(f"   Filename: {filename}")
                print(f"   Row ID: {row_id}")
                print(f"   DB Alias: {db_alias}")

                connection = connections[db_alias]
                with connection.cursor() as cursor:
                    sql = f"UPDATE {actual_table_name} SET {field.target_column} = %s WHERE id = %s"
                    print(f"   SQL: {sql}")
                    cursor.execute(sql, [filename, row_id])
                connection.commit()
                print(f"   ✅ Database updated successfully!")
            except Exception as e:
                # File was saved but DB update failed
                print(f"   ❌ Database update FAILED: {str(e)}")
                import traceback
                traceback.print_exc()
                return {
                    'status': 'warning',
                    'message': f'⚠️ PDF kaydedildi ancak veritabanı güncellenemedi: {str(e)}',
                    'data': {
                        'filename': filename,
                        'file_path': file_path
                    }
                }

        return {
            'status': 'success',
            'message': f'✅ PDF başarıyla yüklendi: {filename}',
            'data': {
                'filename': filename,
                'file_path': file_path
            }
        }

    except Exception as e:
        return {
            'status': 'error',
            'message': f'❌ PDF yükleme hatası: {str(e)}'
        }

