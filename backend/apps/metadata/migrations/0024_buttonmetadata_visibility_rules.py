# Manual migration for adding visibility_rules to ButtonMetadata

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0023_buttonmetadata_droplist_lock_mode'),
    ]

    operations = [
        migrations.AddField(
            model_name='buttonmetadata',
            name='visibility_rules',
            field=models.JSONField(
                blank=True,
                null=True,
                verbose_name='Visibility Rules',
                help_text='Visual condition builder rules for button visibility'
            ),
        ),
    ]
