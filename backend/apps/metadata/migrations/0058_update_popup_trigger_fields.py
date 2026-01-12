# Generated manually

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0057_popupmetadata_popuphistory'),
    ]

    operations = [
        # Add new trigger field
        migrations.AddField(
            model_name='popupmetadata',
            name='trigger',
            field=models.CharField(
                blank=True,
                help_text='Popup tetikleyici seçimi',
                max_length=100,
                null=True,
                verbose_name='Tetikleyici'
            ),
        ),
        # Remove old trigger_type field
        migrations.RemoveField(
            model_name='popupmetadata',
            name='trigger_type',
        ),
        # Remove data_source_table field
        migrations.RemoveField(
            model_name='popupmetadata',
            name='data_source_table',
        ),
    ]
