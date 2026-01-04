"""
Page Models
Pages are user-facing views that wrap tables with filters and custom buttons
"""
from django.db import models
from apps.metadata.models import TableMetadata


class Page(models.Model):
    """
    A Page is a user-facing view that displays a table with:
    - Custom title and description
    - Default filters
    - Custom page-level buttons
    - Custom display settings

    Multiple pages can use the same table with different filters
    """
    # Basic Info
    title = models.CharField(max_length=200, help_text="Sayfa başlığı")
    slug = models.SlugField(max_length=200, unique=True, help_text="URL için slug")
    description = models.TextField(blank=True, help_text="Sayfa açıklaması")
    icon = models.CharField(max_length=10, default='📋', help_text="Sayfa ikonu (emoji)")

    # Table Connection
    base_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='pages',
        help_text="Bu sayfa hangi tabloyu gösterir"
    )

    # Filters and Display
    default_filters = models.JSONField(
        default=dict,
        blank=True,
        help_text="Otomatik uygulanacak filtreler, örn: {'status': 'active'}"
    )

    visible_columns = models.JSONField(
        default=list,
        blank=True,
        help_text="Gösterilecek kolonlar (boşsa hepsi gösterilir)"
    )

    default_sort = models.CharField(
        max_length=100,
        blank=True,
        help_text="Varsayılan sıralama kolonu"
    )

    default_sort_order = models.CharField(
        max_length=4,
        choices=[('asc', 'Artan'), ('desc', 'Azalan')],
        default='asc'
    )

    # Page Settings
    page_size = models.IntegerField(default=25, help_text="Sayfa başına kayıt sayısı")
    allow_create = models.BooleanField(default=True, help_text="Yeni kayıt ekleme izni")
    allow_edit = models.BooleanField(default=True, help_text="Düzenleme izni")
    allow_delete = models.BooleanField(default=True, help_text="Silme izni")
    allow_export = models.BooleanField(default=True, help_text="Export izni")

    # Metadata
    order = models.IntegerField(default=0, help_text="Menüdeki sıra")
    is_active = models.BooleanField(default=True, help_text="Sayfa aktif mi?")
    is_visible_in_menu = models.BooleanField(default=True, help_text="Menüde göster")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'title']
        verbose_name = 'Sayfa'
        verbose_name_plural = 'Sayfalar'

    def __str__(self):
        return self.title

    def get_filters(self):
        """Get combined filters (default + user filters)"""
        return self.default_filters or {}


class PageButton(models.Model):
    """
    Custom buttons for a specific page
    These are in addition to the table's default buttons
    """
    page = models.ForeignKey(
        Page,
        on_delete=models.CASCADE,
        related_name='custom_buttons'
    )

    button_name = models.CharField(max_length=100)
    display_text = models.CharField(max_length=200)

    button_type = models.CharField(
        max_length=20,
        choices=[
            ('page', 'Sayfa Üstü Buton'),  # Shows at top of page
            ('row', 'Satır Butonu'),        # Shows in each row
            ('bulk', 'Toplu İşlem')         # Shows when rows selected
        ],
        default='page'
    )

    button_style = models.CharField(
        max_length=20,
        choices=[
            ('primary', 'Mavi'),
            ('secondary', 'Gri'),
            ('success', 'Yeşil'),
            ('danger', 'Kırmızı'),
            ('warning', 'Sarı'),
            ('info', 'Cyan'),
        ],
        default='primary'
    )

    icon = models.CharField(max_length=10, blank=True)
    function_name = models.CharField(max_length=200, help_text="ozelbutonolustur.py'deki fonksiyon")

    show_condition = models.CharField(
        max_length=500,
        blank=True,
        help_text="Gösterim koşulu (opsiyonel)"
    )

    requires_confirmation = models.BooleanField(default=False)
    confirmation_message = models.CharField(max_length=500, blank=True)

    order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['order', 'button_name']
        verbose_name = 'Sayfa Butonu'
        verbose_name_plural = 'Sayfa Butonları'

    def __str__(self):
        return f"{self.page.title} - {self.display_text}"
