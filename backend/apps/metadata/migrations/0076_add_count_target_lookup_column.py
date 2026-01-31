# Generated migration for count_target_lookup_column field

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0075_add_count_target_offset'),
    ]

    operations = [
        migrations.AddField(
            model_name='triggercondition',
            name='count_target_lookup_column',
            field=models.CharField(
                blank=True,
                help_text='Hedef tabloda payload değerinin aranacağı kolon (örn: plaka_1). Belirtilmezse check_table_column kullanılır.',
                max_length=100,
                null=True,
                verbose_name='Count Hedef Arama Kolonu',
            ),
        ),
    ]
