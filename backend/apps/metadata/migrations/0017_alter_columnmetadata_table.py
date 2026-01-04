# Generated manually

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0016_dialogmetadata_own_table_name'),
    ]

    operations = [
        migrations.AlterField(
            model_name='columnmetadata',
            name='table',
            field=models.ForeignKey(blank=True, help_text='Table this column belongs to (null for dialog-only columns)', null=True, on_delete=django.db.models.deletion.CASCADE, related_name='columns', to='metadata.tablemetadata', verbose_name='Table'),
        ),
    ]
