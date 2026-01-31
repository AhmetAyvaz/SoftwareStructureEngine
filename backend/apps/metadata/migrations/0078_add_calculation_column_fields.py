# Generated migration for calculation column fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0077_add_dialog_date_filter_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='columnmetadata',
            name='is_calculation_column',
            field=models.BooleanField(
                default=False,
                help_text='Make this column auto-calculate from other numeric columns',
                verbose_name='Is Calculation Column'
            ),
        ),
        migrations.AddField(
            model_name='columnmetadata',
            name='calculation_formula',
            field=models.JSONField(
                blank=True,
                null=True,
                help_text="Formula items: [{'column': 'col1', 'operator': '+'}, {'column': 'col2'}]",
                verbose_name='Calculation Formula'
            ),
        ),
    ]
