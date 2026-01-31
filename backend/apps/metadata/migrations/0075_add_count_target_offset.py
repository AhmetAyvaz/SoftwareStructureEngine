# Generated migration for count_target_offset field

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0074_add_additional_check_tables'),
    ]

    operations = [
        migrations.AddField(
            model_name='triggercondition',
            name='count_target_offset',
            field=models.IntegerField(
                blank=True,
                default=0,
                help_text='Hedef değere eklenecek sayı (örn: t+1 için 1)',
                null=True,
                verbose_name='Count Hedef Offset',
            ),
        ),
    ]
