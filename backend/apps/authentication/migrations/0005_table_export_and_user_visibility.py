# Generated manually

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('authentication', '0004_create_superadmin'),
    ]

    operations = [
        # Add new fields to TablePermission
        migrations.AddField(
            model_name='tablepermission',
            name='can_export_pdf',
            field=models.BooleanField(default=False, help_text='Can export table data to PDF', verbose_name='Can Export PDF'),
        ),
        migrations.AddField(
            model_name='tablepermission',
            name='can_export_excel',
            field=models.BooleanField(default=False, help_text='Can export table data to Excel', verbose_name='Can Export Excel'),
        ),
        migrations.AddField(
            model_name='tablepermission',
            name='can_change_view_settings',
            field=models.BooleanField(default=False, help_text='Can modify column visibility and table view settings', verbose_name='Can Change View Settings'),
        ),

        # Create UserVisibilityPermission model
        migrations.CreateModel(
            name='UserVisibilityPermission',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('can_view', models.BooleanField(default=True, help_text='Can see this user in lists and interactions', verbose_name='Can View')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('role', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='user_visibility_permissions', to='auth.group', verbose_name='Role')),
                ('visible_user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='visible_to_roles', to=settings.AUTH_USER_MODEL, verbose_name='Visible User', help_text='User that can be seen by this role')),
            ],
            options={
                'verbose_name': 'User Visibility Permission',
                'verbose_name_plural': 'User Visibility Permissions',
                'db_table': 'user_visibility_permissions',
                'unique_together': {('role', 'visible_user')},
            },
        ),
    ]
