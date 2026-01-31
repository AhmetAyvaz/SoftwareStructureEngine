# Generated migration for visual customization fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0078_add_calculation_column_fields'),
    ]

    operations = [
        # Sidebar Sizes
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_button_size',
            field=models.IntegerField(
                default=56,
                help_text='Height of sidebar buttons in pixels (default: 56)',
                verbose_name='Sidebar Button Size (px)'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_icon_size',
            field=models.IntegerField(
                default=20,
                help_text='Icon size inside sidebar buttons in pixels (default: 20)',
                verbose_name='Sidebar Icon Size (px)'
            ),
        ),
        # Header Logo
        migrations.AddField(
            model_name='appcustomization',
            name='header_logo_size',
            field=models.IntegerField(
                default=36,
                help_text='Header logo container size in pixels (default: 36)',
                verbose_name='Header Logo Size (px)'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='header_logo_image',
            field=models.ImageField(
                blank=True,
                null=True,
                upload_to='customization/',
                help_text='Custom image for header logo (replaces default icon)',
                verbose_name='Header Logo Image'
            ),
        ),
        # Sidebar Custom Icon Images
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_home_image',
            field=models.ImageField(
                blank=True,
                null=True,
                upload_to='customization/icons/',
                verbose_name='Dashboard Icon Image'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_yonetim_image',
            field=models.ImageField(
                blank=True,
                null=True,
                upload_to='customization/icons/',
                verbose_name='Yönetim Icon Image'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_sistem_image',
            field=models.ImageField(
                blank=True,
                null=True,
                upload_to='customization/icons/',
                verbose_name='Sistem Icon Image'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='sidebar_sayfalarim_image',
            field=models.ImageField(
                blank=True,
                null=True,
                upload_to='customization/icons/',
                verbose_name='Sayfalarım Icon Image'
            ),
        ),
        # Theme Colors JSON
        migrations.AddField(
            model_name='appcustomization',
            name='theme_colors',
            field=models.JSONField(
                blank=True,
                default=dict,
                help_text='JSON color config for sidebar and header gradients',
                verbose_name='Theme Colors'
            ),
        ),
    ]
