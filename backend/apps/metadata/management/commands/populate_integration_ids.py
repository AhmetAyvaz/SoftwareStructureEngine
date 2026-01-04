"""
Management command to populate integration_id for all existing records
"""
from django.core.management.base import BaseCommand
from apps.metadata.models import TableMetadata, ColumnMetadata, ButtonMetadata, DialogMetadata


class Command(BaseCommand):
    help = 'Populate integration_id for all existing metadata records'

    def handle(self, *args, **options):
        self.stdout.write('🔄 Populating integration_ids...\n')

        # Update Tables
        tables_updated = 0
        for table in TableMetadata.objects.filter(integration_id__isnull=True):
            # Trigger save to run the signal
            table.save()
            tables_updated += 1
            self.stdout.write(f'  ✓ Table: {table.integration_id}')

        # Update Columns
        columns_updated = 0
        for column in ColumnMetadata.objects.filter(integration_id__isnull=True):
            column.save()
            columns_updated += 1
            if columns_updated <= 10:  # Show first 10
                self.stdout.write(f'  ✓ Column: {column.integration_id}')

        # Update Buttons
        buttons_updated = 0
        for button in ButtonMetadata.objects.filter(integration_id__isnull=True):
            button.save()
            buttons_updated += 1
            if buttons_updated <= 10:  # Show first 10
                self.stdout.write(f'  ✓ Button: {button.integration_id}')

        # Update Dialogs
        dialogs_updated = 0
        for dialog in DialogMetadata.objects.filter(integration_id__isnull=True):
            dialog.save()
            dialogs_updated += 1
            self.stdout.write(f'  ✓ Dialog: {dialog.integration_id}')

        # Summary
        self.stdout.write('\n' + '='*60)
        self.stdout.write(self.style.SUCCESS(f'\n✅ Integration IDs populated successfully!\n'))
        self.stdout.write(f'  📊 Tables updated:  {tables_updated}')
        self.stdout.write(f'  📊 Columns updated: {columns_updated}')
        self.stdout.write(f'  📊 Buttons updated: {buttons_updated}')
        self.stdout.write(f'  📊 Dialogs updated: {dialogs_updated}')
        self.stdout.write(f'\n  🎯 Total: {tables_updated + columns_updated + buttons_updated + dialogs_updated} records\n')
