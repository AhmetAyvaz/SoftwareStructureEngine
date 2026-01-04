# Generated manually

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0015_add_is_row_detail_dialog'),
    ]

    operations = [
        migrations.AddField(
            model_name='dialogmetadata',
            name='own_table_name',
            field=models.CharField(blank=True, help_text="Dialog'un kendi veri tablosu (auto-generated: {dialog_name}_data)", max_length=100, null=True, verbose_name='Own Table Name'),
        ),
    ]
