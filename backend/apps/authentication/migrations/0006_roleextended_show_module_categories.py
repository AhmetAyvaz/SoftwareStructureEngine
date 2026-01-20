# Generated manually for modular sidebar feature

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('authentication', '0005_table_export_and_user_visibility'),
    ]

    operations = [
        migrations.AddField(
            model_name='roleextended',
            name='show_module_categories',
            field=models.BooleanField(
                default=True,
                help_text='Show sidebar menu with collapsible categories (Yönetim, Sistem, Sayfalarım). If disabled, shows flat list.',
                verbose_name='Show Module Categories'
            ),
        ),
    ]
