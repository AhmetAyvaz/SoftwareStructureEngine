# Generated manually for custom_base_url field

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0054_add_dialog_filter_to_button'),
    ]

    operations = [
        migrations.AddField(
            model_name='integrationconfig',
            name='custom_base_url',
            field=models.CharField(
                blank=True,
                null=True,
                max_length=500,
                verbose_name='Custom Base URL',
                help_text='Custom base URL for webhook (e.g., https://your-domain.ngrok-free.dev). Leave empty for localhost.'
            ),
        ),
    ]
