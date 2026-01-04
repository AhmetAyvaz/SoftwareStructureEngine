# Manual migration for adding droplist_lock_mode to ButtonMetadata

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0022_rowmetadata'),
    ]

    operations = [
        migrations.AddField(
            model_name='buttonmetadata',
            name='droplist_lock_mode',
            field=models.CharField(
                blank=True,
                choices=[('lock', 'Kilitle'), ('unlock', 'Kilidi Aç')],
                default='lock',
                help_text='Lock or unlock droplist (only for confirm_dropdown action)',
                max_length=10,
                null=True,
                verbose_name='Droplist Lock Mode'
            ),
        ),
    ]
