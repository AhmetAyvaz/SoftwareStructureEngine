# Generated migration for FieldMetadata model

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0024_buttonmetadata_visibility_rules'),
    ]

    operations = [
        migrations.CreateModel(
            name='FieldMetadata',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('field_name', models.CharField(db_index=True, help_text='Unique identifier for this field (e.g., "customer_name", "order_date")', max_length=100, unique=True, verbose_name='Field Name')),
                ('integration_id', models.CharField(blank=True, db_index=True, help_text='Unique ID for integration mapping (auto-generated: FLD_{field_name})', max_length=200, null=True, unique=True, verbose_name='Integration ID')),
                ('display_name', models.CharField(help_text='User-friendly label shown in forms', max_length=200, verbose_name='Display Name')),
                ('description', models.TextField(blank=True, help_text='Optional description of what this field is for', verbose_name='Description')),
                ('field_type', models.CharField(choices=[('text', 'Text'), ('textarea', 'Text Area'), ('number', 'Number'), ('email', 'Email'), ('password', 'Password'), ('date', 'Date'), ('datetime', 'Date Time'), ('select', 'Select Dropdown'), ('multiselect', 'Multi-Select'), ('checkbox', 'Checkbox'), ('radio', 'Radio Buttons'), ('file', 'File Upload'), ('color', 'Color Picker')], default='text', help_text='Type of input field', max_length=50, verbose_name='Field Type')),
                ('target_column', models.CharField(blank=True, help_text='Which table column this field writes data to', max_length=100, null=True, verbose_name='Target Column')),
                ('is_required', models.BooleanField(default=False, help_text='Is this field mandatory?', verbose_name='Required')),
                ('validation_regex', models.CharField(blank=True, help_text='Regular expression for validation', max_length=500, null=True, verbose_name='Validation Regex')),
                ('default_value', models.CharField(blank=True, help_text='Default value for this field', max_length=500, null=True, verbose_name='Default Value')),
                ('min_length', models.IntegerField(blank=True, help_text='Minimum character length (for text fields)', null=True, verbose_name='Min Length')),
                ('max_length', models.IntegerField(blank=True, help_text='Maximum character length (for text fields)', null=True, verbose_name='Max Length')),
                ('min_value', models.DecimalField(blank=True, decimal_places=2, help_text='Minimum value (for number fields)', max_digits=20, null=True, verbose_name='Min Value')),
                ('max_value', models.DecimalField(blank=True, decimal_places=2, help_text='Maximum value (for number fields)', max_digits=20, null=True, verbose_name='Max Value')),
                ('placeholder', models.CharField(blank=True, help_text='Placeholder text shown in empty field', max_length=200, verbose_name='Placeholder')),
                ('help_text', models.CharField(blank=True, help_text='Additional help text shown below field', max_length=500, verbose_name='Help Text')),
                ('input_width', models.CharField(choices=[('full', 'Full Width'), ('half', 'Half Width'), ('third', 'Third Width'), ('quarter', 'Quarter Width')], default='full', help_text='Width of the input field in forms', max_length=20, verbose_name='Input Width')),
                ('order', models.IntegerField(default=0, help_text='Display order in forms', verbose_name='Order')),
                ('options', models.JSONField(blank=True, help_text='Options for select/radio/checkbox fields (JSON array)', null=True, verbose_name='Options')),
                ('is_active', models.BooleanField(default=True, help_text='Is this field currently active?', verbose_name='Active')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('table', models.ForeignKey(blank=True, help_text='Which table/page this field belongs to', null=True, on_delete=django.db.models.deletion.CASCADE, related_name='fields', to='metadata.tablemetadata', verbose_name='Table')),
                ('dialogs', models.ManyToManyField(blank=True, help_text='Which dialogs use this field', related_name='dialog_fields', to='metadata.dialogmetadata', verbose_name='Used in Dialogs')),
            ],
            options={
                'verbose_name': 'Field Metadata',
                'verbose_name_plural': 'Field Metadata',
                'db_table': 'field_metadata',
                'ordering': ['order', 'field_name'],
            },
        ),
    ]
