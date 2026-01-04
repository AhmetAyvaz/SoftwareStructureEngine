"""
Management command to create initial users and roles
Usage: python manage.py create_initial_users
"""
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User, Group
from apps.authentication.models import UserProfile, RoleExtended


class Command(BaseCommand):
    help = 'Create initial superadmin and admin users with roles'

    def handle(self, *args, **options):
        self.stdout.write('Creating initial users and roles...')

        # ============================================================================
        # CREATE ROLES
        # ============================================================================

        # 1. Superadmin Role
        superadmin_role, created = Group.objects.get_or_create(name='Süperadmin')
        if created:
            RoleExtended.objects.create(
                group=superadmin_role,
                description='Tam yetki - Her şeyi yapabilir',
                can_view_pages=True,
                can_create_pages=True,
                can_edit_pages=True,
                can_delete_pages=True,
                can_manage_buttons=True,
                can_manage_columns=True,
                can_manage_users=True,
                can_manage_roles=True,
                can_export_data=True,
            )
            self.stdout.write(self.style.SUCCESS('✓ Süperadmin rolü oluşturuldu'))
        else:
            self.stdout.write(self.style.WARNING('⚠ Süperadmin rolü zaten var'))

        # 2. Admin Role
        admin_role, created = Group.objects.get_or_create(name='Admin')
        if created:
            RoleExtended.objects.create(
                group=admin_role,
                description='Sınırlı yetki - Sayfaları görebilir, düzenleyemez',
                can_view_pages=True,
                can_create_pages=False,
                can_edit_pages=False,
                can_delete_pages=False,
                can_manage_buttons=False,
                can_manage_columns=False,
                can_manage_users=False,
                can_manage_roles=False,
                can_export_data=True,
            )
            self.stdout.write(self.style.SUCCESS('✓ Admin rolü oluşturuldu'))
        else:
            self.stdout.write(self.style.WARNING('⚠ Admin rolü zaten var'))

        # ============================================================================
        # CREATE USERS
        # ============================================================================

        # 1. Superadmin User
        if not User.objects.filter(username='süperadmin').exists():
            superadmin_user = User.objects.create_user(
                username='süperadmin',
                email='superadmin@megayapi.com',
                password='süperadmin.123',
                is_staff=True,
                is_superuser=True,
                first_name='Süper',
                last_name='Admin'
            )
            superadmin_user.groups.add(superadmin_role)

            # Create profile
            UserProfile.objects.create(
                user=superadmin_user,
                phone='',
                company_code='default'
            )

            self.stdout.write(self.style.SUCCESS(
                '✓ Süperadmin kullanıcısı oluşturuldu'
            ))
            self.stdout.write(self.style.SUCCESS(
                '   Kullanıcı Adı: süperadmin'
            ))
            self.stdout.write(self.style.SUCCESS(
                '   Şifre: süperadmin.123'
            ))
        else:
            self.stdout.write(self.style.WARNING('⚠ Süperadmin kullanıcısı zaten var'))

        # 2. Admin User
        if not User.objects.filter(username='admin').exists():
            admin_user = User.objects.create_user(
                username='admin',
                email='admin@megayapi.com',
                password='admin.123',
                is_staff=True,
                is_superuser=False,
                first_name='Admin',
                last_name='User'
            )
            admin_user.groups.add(admin_role)

            # Create profile
            UserProfile.objects.create(
                user=admin_user,
                phone='',
                company_code='default'
            )

            self.stdout.write(self.style.SUCCESS(
                '✓ Admin kullanıcısı oluşturuldu'
            ))
            self.stdout.write(self.style.SUCCESS(
                '   Kullanıcı Adı: admin'
            ))
            self.stdout.write(self.style.SUCCESS(
                '   Şifre: admin.123'
            ))
        else:
            self.stdout.write(self.style.WARNING('⚠ Admin kullanıcısı zaten var'))

        self.stdout.write(self.style.SUCCESS('\n✅ İlk kullanıcılar başarıyla oluşturuldu!'))
