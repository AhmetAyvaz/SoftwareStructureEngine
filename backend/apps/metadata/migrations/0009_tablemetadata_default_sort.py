# Generated manually for default sorting fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0008_buttonmetadata_integration_id_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='tablemetadata',
            name='default_sort_column',
            field=models.CharField(
                blank=True,
                help_text='Column to sort by default (e.g., "id" or "created_at")',
                max_length=100,
                null=True,
                verbose_name='Default Sort Column'
            ),
        ),
        migrations.AddField(
            model_name='tablemetadata',
            name='default_sort_order',
            field=models.CharField(
                choices=[
                    ('asc', 'FIFO - İlk Giren Üstte (Ascending)'),
                    ('desc', 'LIFO - Son Giren Üstte (Descending)')
                ],
                default='desc',
                help_text='FIFO: Oldest records first | LIFO: Newest records first',
                max_length=10,
                verbose_name='Default Sort Order'
            ),
        ),
    ]
