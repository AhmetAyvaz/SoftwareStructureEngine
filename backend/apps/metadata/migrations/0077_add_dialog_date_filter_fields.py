# Generated migration for dialog date filtering fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0076_add_count_target_lookup_column'),
    ]

    operations = [
        migrations.AddField(
            model_name='buttonmetadata',
            name='dialog_date_filter_enabled',
            field=models.BooleanField(
                default=False,
                help_text='Dialog verilerini aynı gün ile sınırla (DATE karşılaştırması)',
                verbose_name='Tarih Filtreleme Aktif'
            ),
        ),
        migrations.AddField(
            model_name='buttonmetadata',
            name='dialog_date_filter_column',
            field=models.CharField(
                blank=True,
                default='created_at',
                help_text='Dialog tablosunda tarih karşılaştırması yapılacak kolon (örn: created_at)',
                max_length=100,
                verbose_name='Dialog Tarih Kolonu'
            ),
        ),
        migrations.AddField(
            model_name='buttonmetadata',
            name='row_date_source_column',
            field=models.CharField(
                blank=True,
                default='created_at',
                help_text='Kaynak satırdan alınacak tarih kolonu (örn: created_at)',
                max_length=100,
                verbose_name='Satır Tarih Kaynak Kolonu'
            ),
        ),
    ]
