# Generated manually for customization fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('metadata', '0067_pdftemplate_table_row_alternating_colors_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='appcustomization',
            name='browser_title',
            field=models.CharField(
                default='MegaYapı',
                help_text='Title displayed in browser tab',
                max_length=100,
                verbose_name='Browser Title'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='login_title',
            field=models.CharField(
                default='MegaYapı',
                help_text='Main title displayed on login page',
                max_length=100,
                verbose_name='Login Page Title'
            ),
        ),
        migrations.AddField(
            model_name='appcustomization',
            name='login_subtitle',
            field=models.CharField(
                default='Hoş Geldiniz',
                help_text='Subtitle displayed on login page',
                max_length=200,
                verbose_name='Login Page Subtitle'
            ),
        ),
    ]
