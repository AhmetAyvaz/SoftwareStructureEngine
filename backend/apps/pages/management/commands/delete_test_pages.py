"""
Management command to delete test/demo pages
"""
from django.core.management.base import BaseCommand
from django.db import models
from apps.pages.models import Page


class Command(BaseCommand):
    help = 'Deletes test and demo pages from the database'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Show what would be deleted without actually deleting',
        )
        parser.add_argument(
            '--slug',
            type=str,
            help='Delete specific page by slug',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        specific_slug = options.get('slug')

        if specific_slug:
            # Delete specific page by slug
            pages = Page.objects.filter(slug=specific_slug)
        else:
            # Find pages with "test" or "entegrasyon" in title or slug
            pages = Page.objects.filter(
                models.Q(title__icontains='test') |
                models.Q(title__icontains='entegrasyon') |
                models.Q(slug__icontains='test') |
                models.Q(slug__icontains='entegrasyon')
            )

        if not pages.exists():
            self.stdout.write(self.style.WARNING('No test pages found.'))
            return

        self.stdout.write(self.style.NOTICE(f'\nFound {pages.count()} test page(s):'))
        for page in pages:
            self.stdout.write(f'  - {page.title} (slug: {page.slug})')

        if dry_run:
            self.stdout.write(self.style.WARNING('\n[DRY RUN] No pages were deleted.'))
        else:
            deleted_count = pages.count()
            pages.delete()
            self.stdout.write(
                self.style.SUCCESS(f'\n✓ Successfully deleted {deleted_count} test page(s).')
            )
