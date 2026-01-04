# Generated manually - Remove form_mode field from TableMetadata

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0017_alter_columnmetadata_table'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='tablemetadata',
            name='form_mode',
        ),
    ]
