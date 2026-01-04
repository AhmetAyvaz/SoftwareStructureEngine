# Manual migration for RowMetadata

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0021_buttonmetadata_target_column_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='RowMetadata',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('table_name', models.CharField(db_index=True, help_text='Name of the table this metadata belongs to', max_length=100, verbose_name='Table Name')),
                ('row_id', models.IntegerField(db_index=True, help_text='ID of the row in the table', verbose_name='Row ID')),
                ('metadata', models.JSONField(default=dict, help_text='JSON metadata for the row (e.g., confirmed_droplists: {column_name: true})', verbose_name='Metadata')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Row Metadata',
                'verbose_name_plural': 'Row Metadata',
                'db_table': 'row_metadata',
                'indexes': [models.Index(fields=['table_name', 'row_id'], name='row_metadata_idx')],
                'unique_together': {('table_name', 'row_id')},
            },
        ),
    ]
