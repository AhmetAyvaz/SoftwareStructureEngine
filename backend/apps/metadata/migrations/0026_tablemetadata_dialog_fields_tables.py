# Generated manually

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0025_fieldmetadata'),
    ]

    operations = [
        migrations.AddField(
            model_name='tablemetadata',
            name='dialog_fields_tables',
            field=models.ManyToManyField(
                blank=True,
                help_text='Dialogs that use this table as a field/component',
                related_name='table_fields',
                to='metadata.dialogmetadata',
                verbose_name='Dialog Fields (Tables)'
            ),
        ),
    ]
