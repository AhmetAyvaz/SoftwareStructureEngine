"""
Tüm metadata-database uyumsuzluklarını düzelten script
"""
import os
import django
import sqlite3

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

# Django'yu başlat
try:
    django.setup()
except Exception as e:
    print(f"Django setup hatası (normal olabilir): {e}")

from apps.metadata.models import ColumnMetadata, TableMetadata

def fix_issues():
    print("=" * 60)
    print("SORUNLAR DÜZELTİLİYOR...")
    print("=" * 60)

    # 1. Invoices tablosundan "bb" kolonunu sil (metadata'dan)
    print("\n1. Invoices tablosundan 'bb' kolonunu siliyorum...")
    try:
        bb_columns = ColumnMetadata.objects.filter(
            table__table_name='invoices',
            column_name='bb'
        )
        count = bb_columns.count()
        bb_columns.delete()
        print(f"   [OK] {count} adet 'bb' kolonu silindi")
    except Exception as e:
        print(f"   [!] Hata: {e}")

    # 2. Bakalim tablosu için veritabanını oluştur
    print("\n2. Bakalim tablosunu veritabanında oluşturuyorum...")
    try:
        conn = sqlite3.connect('db.sqlite3')
        cursor = conn.cursor()

        # Tablo var mı kontrol et
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='bakalim'")
        if cursor.fetchone():
            print("   [!] Tablo zaten var, siliniyor...")
            cursor.execute("DROP TABLE bakalim")

        # Tabloyu oluştur
        cursor.execute("""
            CREATE TABLE bakalim (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Örnek veri ekle
        cursor.execute("""
            INSERT INTO bakalim (name, description) VALUES
            ('Test 1', 'İlk test'),
            ('Test 2', 'İkinci test'),
            ('Test 3', 'Üçüncü test')
        """)

        conn.commit()
        conn.close()
        print("   [OK] Bakalim tablosu oluşturuldu ve örnek veriler eklendi")
    except Exception as e:
        print(f"   [X] Hata: {e}")

    # 3. Bakalim tablosu için metadata kolonları oluştur
    print("\n3. Bakalim tablosu için kolonları oluşturuyorum...")
    try:
        bakalim_table = TableMetadata.objects.get(table_name='bakalim')

        # Mevcut kolonları temizle
        ColumnMetadata.objects.filter(table=bakalim_table).delete()

        # Kolonları oluştur
        columns = [
            {
                'column_name': 'id',
                'display_name': 'ID',
                'data_type': 'number',
                'input_type': 'number',
                'is_visible_in_table': True,
                'is_visible_in_form': False,
                'is_sortable': True,
                'is_filterable': True,
                'order': 1
            },
            {
                'column_name': 'name',
                'display_name': 'İsim',
                'data_type': 'string',
                'input_type': 'text',
                'is_visible_in_table': True,
                'is_visible_in_form': True,
                'is_required': True,
                'is_sortable': True,
                'is_filterable': True,
                'order': 2
            },
            {
                'column_name': 'description',
                'display_name': 'Açıklama',
                'data_type': 'string',
                'input_type': 'textarea',
                'is_visible_in_table': True,
                'is_visible_in_form': True,
                'is_sortable': False,
                'is_filterable': True,
                'order': 3
            },
            {
                'column_name': 'created_at',
                'display_name': 'Oluşturma Tarihi',
                'data_type': 'datetime',
                'input_type': 'datetime',
                'is_visible_in_table': True,
                'is_visible_in_form': False,
                'is_sortable': True,
                'is_filterable': True,
                'order': 4
            }
        ]

        for col_data in columns:
            ColumnMetadata.objects.create(
                table=bakalim_table,
                **col_data
            )

        print(f"   [OK] {len(columns)} kolon oluşturuldu")

    except TableMetadata.DoesNotExist:
        print("   [!] Bakalim tablosu metadata'da bulunamadı!")
    except Exception as e:
        print(f"   [X] Hata: {e}")

    print("\n" + "=" * 60)
    print("DÜZELTİLME TAMAMLANDI!")
    print("=" * 60)
    print("\nŞimdi yapmanız gerekenler:")
    print("1. Tarayıcıyı yenileyin (F5)")
    print("2. Bakalim tablosunu kontrol edin")
    print("3. Invoices tablosunu kontrol edin")
    print("\nEğer hala sorun varsa, backend'i yeniden başlatın:")
    print("  python manage.py runserver 8001")

if __name__ == '__main__':
    fix_issues()
