"""
Sync Columns Management Command
Ensures all metadata columns exist in physical database tables
"""
from django.core.management.base import BaseCommand
from django.db import connections
from apps.metadata.models import ColumnMetadata, TableMetadata


class Command(BaseCommand):
    help = 'Sync metadata columns with physical database tables'

    def add_arguments(self, parser):
        parser.add_argument(
            '--table',
            type=str,
            help='Specific table to sync (optional)',
        )

    def handle(self, *args, **options):
        table_name = options.get('table')

        if table_name:
            tables = TableMetadata.objects.filter(table_name=table_name)
        else:
            tables = TableMetadata.objects.all()

        total_added = 0

        for table in tables:
            self.stdout.write(f"\n{'='*60}")
            self.stdout.write(f"Syncing table: {table.table_name}")
            self.stdout.write('='*60)

            # Get metadata columns
            metadata_cols = set(
                ColumnMetadata.objects
                .filter(table=table)
                .values_list('column_name', flat=True)
            )

            # Get actual database columns
            try:
                with connections[table.database_alias].cursor() as cursor:
                    if table.database_alias == 'default' or 'sqlite' in connections[table.database_alias].settings_dict['ENGINE']:
                        cursor.execute(f"PRAGMA table_info({table.table_name})")
                        db_cols = set(row[1] for row in cursor.fetchall())
                    else:
                        # PostgreSQL/MySQL
                        cursor.execute(f"SELECT column_name FROM information_schema.columns WHERE table_name = '{table.table_name}'")
                        db_cols = set(row[0] for row in cursor.fetchall())
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"Error reading table: {e}"))
                continue

            # Find missing columns
            missing = metadata_cols - db_cols

            self.stdout.write(f"Metadata columns: {len(metadata_cols)}")
            self.stdout.write(f"Database columns: {len(db_cols)}")
            self.stdout.write(f"Missing columns: {len(missing)}")

            if not missing:
                self.stdout.write(self.style.SUCCESS("[OK] All columns are synced!"))
                continue

            # Add missing columns
            type_map = {
                'string': 'TEXT',
                'number': 'REAL',
                'integer': 'INTEGER',
                'boolean': 'INTEGER',
                'date': 'TEXT',
                'datetime': 'TEXT',
                'email': 'TEXT',
                'url': 'TEXT',
                'phone': 'TEXT',
                'json': 'TEXT',
                'file': 'TEXT',
                'image': 'TEXT',
            }

            for col_name in sorted(missing):
                col = ColumnMetadata.objects.get(
                    column_name=col_name,
                    table=table
                )

                sql_type = type_map.get(col.data_type, 'TEXT')

                # Build SQL
                sql = f"ALTER TABLE {table.table_name} ADD COLUMN {col_name} {sql_type}"

                # Add default value if specified
                if col.default_value:
                    sql += f" DEFAULT '{col.default_value}'"

                try:
                    with connections[table.database_alias].cursor() as cursor:
                        cursor.execute(sql)

                    self.stdout.write(
                        self.style.SUCCESS(f"  [OK] Added: {col_name} ({sql_type})")
                    )
                    total_added += 1

                except Exception as e:
                    self.stdout.write(
                        self.style.ERROR(f"  [ERROR] Failed to add {col_name}: {e}")
                    )

        self.stdout.write(f"\n{'='*60}")
        self.stdout.write(self.style.SUCCESS(f"[OK] Sync complete! Added {total_added} columns."))
        self.stdout.write('='*60)
