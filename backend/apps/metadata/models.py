"""
Metadata Engine Models
Defines the schema, UI configuration, and permissions for dynamic tables
"""
from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext_lazy as _


class TableMetadata(models.Model):
    """
    Defines metadata for a dynamic table.
    Each table has columns, buttons, and access permissions.
    """
    table_name = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        verbose_name=_("Table Name"),
        help_text=_("Database table name")
    )

    integration_id = models.CharField(
        max_length=200,
        unique=True,
        blank=True,
        null=True,
        db_index=True,
        verbose_name=_("Integration ID"),
        help_text=_("Unique ID for integration mapping (auto-generated: TBL_{table_name})")
    )

    display_name = models.CharField(
        max_length=200,
        verbose_name=_("Display Name"),
        help_text=_("User-friendly name shown in UI")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description")
    )

    # Database Configuration
    database_alias = models.CharField(
        max_length=50,
        default='default',
        verbose_name=_("Database Alias"),
        help_text=_("Which database to query (company_code or 'default')")
    )

    # UI Configuration
    icon = models.CharField(
        max_length=50,
        blank=True,
        verbose_name=_("Icon"),
        help_text=_("Icon name for sidebar/menu")
    )

    default_page_size = models.IntegerField(
        default=25,
        verbose_name=_("Default Page Size")
    )

    allow_export_pdf = models.BooleanField(
        default=True,
        verbose_name=_("Allow PDF Export")
    )

    allow_export_excel = models.BooleanField(
        default=True,
        verbose_name=_("Allow Excel Export")
    )

    # Display Location - Where this table appears
    display_location = models.CharField(
        max_length=20,
        choices=[
            ('page', 'Sidebar Page'),
            ('dialog_only', 'Dialog Only (Not in Sidebar)'),
        ],
        default='page',
        verbose_name=_("Display Location"),
        help_text=_("Where this table should appear: in sidebar or only for dialogs")
    )

    # Shared Table Configuration (DEPRECATED - Use parent/child instead)
    shared_table_group = models.ForeignKey(
        'SharedTableGroup',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tables',
        verbose_name=_("Shared Table Group"),
        help_text=_("DEPRECATED: Use parent_table instead")
    )

    # Parent/Child Table Configuration (NEW)
    is_parent = models.BooleanField(
        default=False,
        verbose_name=_("Is Parent Table"),
        help_text=_("Parent tables have their own columns and can have child tables")
    )

    is_child = models.BooleanField(
        default=False,
        verbose_name=_("Is Child Table"),
        help_text=_("Child tables inherit columns from their parent table")
    )

    parent_table = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,  # Cascade delete: Delete children when parent is deleted
        null=True,
        blank=True,
        related_name='children',
        verbose_name=_("Parent Table"),
        help_text=_("Parent table this child inherits from")
    )

    parent_visibility = models.CharField(
        max_length=20,
        choices=[
            ('sidebar', 'Sidebar\'da Göster (Sayfa)'),
            ('hidden', 'Arkaplanda (Gizli)'),
            ('both', 'Her İkisi de'),
        ],
        default='sidebar',
        blank=True,
        verbose_name=_("Parent Visibility"),
        help_text=_("How parent table appears in UI (only for is_parent=True)")
    )

    # Default Sorting Configuration
    default_sort_column = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Default Sort Column"),
        help_text=_("Column to sort by default (e.g., 'id' or 'created_at')")
    )

    default_sort_order = models.CharField(
        max_length=10,
        choices=[
            ('asc', 'FIFO - İlk Giren Üstte (Ascending)'),
            ('desc', 'LIFO - Son Giren Üstte (Descending)')
        ],
        default='desc',
        verbose_name=_("Default Sort Order"),
        help_text=_("FIFO: Oldest records first | LIFO: Newest records first")
    )

    # Table-specific description (for shared tables)
    table_description = models.TextField(
        blank=True,
        verbose_name=_("Table-Specific Description"),
        help_text=_("Description specific to this table (shown in UI, useful for shared tables)")
    )

    # Table-level configuration (for shared tables)
    table_config = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Table Configuration"),
        help_text=_("Table-level configuration including status filters, custom sorting, etc.")
    )

    # Record Display Limit
    display_days_limit = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Kayıt Gösterim Süresi (Gün)"),
        help_text=_("Kaç günlük kayıtlar gösterilsin? (örn: 5 = son 5 gün). Boş bırakılırsa tüm kayıtlar gösterilir.")
    )

    # Dialog Integration - Tables can be used as fields in dialogs
    dialog_fields_tables = models.ManyToManyField(
        'DialogMetadata',
        related_name='table_fields',
        blank=True,
        verbose_name=_("Dialog Fields (Tables)"),
        help_text=_("Dialogs that use this table as a field/component")
    )

    # PDF Template Configuration
    pdf_template = models.ForeignKey(
        'PDFTemplate',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tables',
        verbose_name=_("PDF Template"),
        help_text=_("Custom PDF template for this table (optional)")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'table_metadata'
        verbose_name = _("Table Metadata")
        verbose_name_plural = _("Table Metadata")
        ordering = ['display_name']

    def save(self, *args, **kwargs):
        # Auto-generate integration_id if not set
        if not self.integration_id:
            self.integration_id = f"TBL_{self.table_name.upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return self.display_name


class ColumnMetadata(models.Model):
    """
    Defines metadata for a table column.
    Controls data type, visibility, validation, and UI rendering.
    """

    DATA_TYPE_CHOICES = [
        ('string', 'String'),
        ('number', 'Number'),
        ('boolean', 'Boolean'),
        ('date', 'Date'),
        ('datetime', 'DateTime'),
        ('email', 'Email'),
        ('url', 'URL'),
        ('phone', 'Phone'),
        ('json', 'JSON'),
        ('file', 'File'),
        ('image', 'Image'),
    ]

    INPUT_TYPE_CHOICES = [
        ('text', 'Text Input'),
        ('textarea', 'Text Area'),
        ('number', 'Number Input'),
        ('email', 'Email Input'),
        ('password', 'Password Input'),
        ('date', 'Date Picker'),
        ('datetime', 'DateTime Picker'),
        ('select', 'Dropdown Select'),
        ('multiselect', 'Multi Select'),
        ('checkbox', 'Checkbox'),
        ('radio', 'Radio Buttons'),
        ('file', 'File Upload'),
        ('color', 'Color Picker'),
        ('richtext', 'Rich Text Editor'),
    ]

    table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='columns',
        null=True,
        blank=True,
        verbose_name=_("Table"),
        help_text=_("Table this column belongs to (null for dialog-only columns)")
    )

    ui_id = models.CharField(
        max_length=100,
        unique=True,
        blank=True,
        null=True,
        verbose_name=_("UI ID"),
        help_text=_("Unique ID for connecting UI elements (auto-generated)")
    )

    column_name = models.CharField(
        max_length=100,
        verbose_name=_("Column Name"),
        help_text=_("Database column name")
    )

    display_name = models.CharField(
        max_length=200,
        verbose_name=_("Display Name"),
        help_text=_("Label shown in UI")
    )

    data_type = models.CharField(
        max_length=20,
        choices=DATA_TYPE_CHOICES,
        default='string',
        verbose_name=_("Data Type")
    )

    input_type = models.CharField(
        max_length=20,
        choices=INPUT_TYPE_CHOICES,
        default='text',
        verbose_name=_("Input Type")
    )

    # Display Configuration
    is_visible_in_table = models.BooleanField(
        default=True,
        verbose_name=_("Visible in Table")
    )

    is_visible_in_form = models.BooleanField(
        default=True,
        verbose_name=_("Visible in Form")
    )

    is_sortable = models.BooleanField(
        default=True,
        verbose_name=_("Sortable")
    )

    is_filterable = models.BooleanField(
        default=True,
        verbose_name=_("Filterable")
    )

    # Validation
    is_required = models.BooleanField(
        default=False,
        verbose_name=_("Required")
    )

    is_unique = models.BooleanField(
        default=False,
        verbose_name=_("Unique")
    )

    max_length = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Max Length")
    )

    min_value = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Min Value")
    )

    max_value = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Max Value")
    )

    validation_regex = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Validation Regex")
    )

    # Options for select/multiselect
    options = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Options"),
        help_text=_("Array of {value, label} for select inputs")
    )

    # Options source (for dynamic selects)
    options_source = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Options Source"),
        help_text=_("API endpoint or SQL query for dynamic options")
    )

    # Display order
    order = models.IntegerField(
        default=0,
        verbose_name=_("Display Order")
    )

    # Default value
    default_value = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Default Value")
    )

    # Data Source & Integration Configuration
    DATA_SOURCE_CHOICES = [
        ('manual', 'Manual Input'),
        ('auto_func', 'Auto Function'),
        ('external_readonly', 'External Read-Only'),
        ('dynamic_select', 'Dynamic Select'),
        ('auto_timestamp', 'Auto Timestamp'),
    ]

    data_source = models.CharField(
        max_length=20,
        choices=DATA_SOURCE_CHOICES,
        default='manual',
        verbose_name=_("Data Source"),
        help_text=_("How this field gets its data")
    )

    integration_id = models.CharField(
        max_length=200,
        unique=True,
        blank=True,
        null=True,
        verbose_name=_("Integration ID"),
        help_text=_("Unique ID for mapping integration data (auto-generated)")
    )

    input_field_id = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_("Input Field ID"),
        help_text=_("For manual input: which input field to get data from")
    )

    source_function = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Source Function"),
        help_text=_("Python function name from ozelbutonolustur.py or entegrasyon.py")
    )

    field_mapping = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Field Mapping"),
        help_text=_(
            "Map external API/function response keys to this column. "
            "Format: {'api_key': 'column_name', 'nested.key': 'another_column'}"
        )
    )

    refresh_interval = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Auto-Refresh Interval (seconds)"),
        help_text=_("For auto_func columns, how often to refresh data (0 = on save only)")
    )

    # Dropdown/Droplist Configuration
    is_dropdown = models.BooleanField(
        default=False,
        verbose_name=_("Is Dropdown Column"),
        help_text=_("Make this column a dropdown with predefined options")
    )

    dropdown_options = models.TextField(
        blank=True,
        verbose_name=_("Dropdown Options"),
        help_text=_("Comma-separated list of dropdown options (e.g., 'Option1, Option2, Option3')")
    )

    # Status Column Configuration
    is_status_column = models.BooleanField(
        default=False,
        verbose_name=_("Is Status Column"),
        help_text=_("Make this column a status column with colored badges")
    )

    status_options = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Status Options"),
        help_text=_("Status configuration: [{'label': 'Status Name', 'color': '#hex', 'blink': true/false}]")
    )

    # Auto Timestamp Configuration
    TIMESTAMP_FORMAT_CHOICES = [
        ('%d/%m/%Y %H:%M:%S', 'Gün/Ay/Yıl Saat:Dakika:Saniye (31/12/2025 15:30:45)'),
        ('%d/%m/%Y', 'Gün/Ay/Yıl (31/12/2025)'),
        ('%d/%m/%Y %H:%M', 'Gün/Ay/Yıl Saat:Dakika (31/12/2025 15:30)'),
        ('%Y-%m-%d %H:%M:%S', 'SQL Format (2025-12-31 15:30:45)'),
        ('%Y-%m-%d', 'SQL Tarih (2025-12-31)'),
        ('%d.%m.%Y %H:%M:%S', 'Noktalı Format (31.12.2025 15:30:45)'),
        ('%d.%m.%Y', 'Noktalı Tarih (31.12.2025)'),
    ]

    timestamp_format = models.CharField(
        max_length=100,
        default='%d/%m/%Y %H:%M:%S',
        blank=True,
        verbose_name=_("Timestamp Format"),
        help_text=_("Tarih formatını seçin veya özel Python strftime formatı yazın")
    )

    # Auto-Timestamp Button Trigger
    auto_timestamp_on_button = models.BooleanField(
        default=False,
        verbose_name=_("Auto Timestamp on Button Click"),
        help_text=_("Eğer True ise, belirtilen butona basıldığında bu kolona otomatik tarih/saat yazılır")
    )

    auto_timestamp_button = models.ForeignKey(
        'ButtonMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='auto_timestamp_columns',
        verbose_name=_("Auto Timestamp Button"),
        help_text=_("Bu butona basıldığında otomatik tarih/saat güncellenecek")
    )

    # Calculation Column Configuration
    is_calculation_column = models.BooleanField(
        default=False,
        verbose_name=_("Is Calculation Column"),
        help_text=_("Make this column auto-calculate from other numeric columns")
    )

    calculation_formula = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Calculation Formula"),
        help_text=_("Formula items: [{'column': 'col1', 'operator': '+'}, {'column': 'col2'}]")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'column_metadata'
        verbose_name = _("Column Metadata")
        verbose_name_plural = _("Column Metadata")
        ordering = ['table', 'order', 'id']
        unique_together = ['table', 'column_name']

    def save(self, *args, **kwargs):
        # Validation: A column can only be one special type
        special_types = [self.is_dropdown, self.is_status_column, self.is_calculation_column]
        if sum(bool(x) for x in special_types) > 1:
            from django.core.exceptions import ValidationError
            raise ValidationError("A column can only be one special type (dropdown, status, or calculation)")

        # Auto-generate ui_id if not set
        if not self.ui_id:
            self.ui_id = f"COL_{self.table.table_name}_{self.column_name}"

        # Auto-generate integration_id if not set (for non-manual data sources)
        # Only generate on CREATE, not on UPDATE (check if pk exists)
        if not self.pk and not self.integration_id and self.data_source != 'manual':
            self.integration_id = f"{self.column_name}_{self.data_source}"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.table.table_name}.{self.column_name}"


class ButtonMetadata(models.Model):
    """
    Defines buttons/actions that appear in the table rows or header.
    Each button can trigger a Python function from ozelbutonolustur.py
    """

    BUTTON_TYPE_CHOICES = [
        ('row', 'Row Action'),
        ('genel', 'Genel Action'),
        ('bulk', 'Bulk Action'),
        ('dialog_button', 'Dialog Button'),
    ]

    BUTTON_STYLE_CHOICES = [
        ('primary', 'Primary'),
        ('secondary', 'Secondary'),
        ('success', 'Success'),
        ('danger', 'Danger'),
        ('warning', 'Warning'),
        ('info', 'Info'),
    ]

    BUTTON_ACTION_CHOICES = [
        ('default', 'Default Function'),
        ('open_dialog', 'Open Dialog'),
        ('change_status', 'Change Status'),
        ('confirm_dropdown', 'Confirm Dropdown Selection'),
        ('open_pdf', 'Open PDF File'),
        ('delete_record', 'Delete Record'),
    ]

    DISPLAY_MODE_CHOICES = [
        ('icon_text', 'Icon + Text'),
        ('icon_only', 'Icon Only'),
        ('text_only', 'Text Only'),
    ]

    table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='buttons',
        null=True,
        blank=True,
        verbose_name=_("Table"),
        help_text=_("Positioning table - where the button appears in UI (NULL for dialog buttons)")
    )

    data_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='data_processing_buttons',
        null=True,
        blank=True,
        verbose_name=_("Data Processing Table"),
        help_text=_("Physical database table for data operations (for child tables, use parent table)")
    )

    ui_id = models.CharField(
        max_length=100,
        unique=True,
        blank=True,
        null=True,
        verbose_name=_("UI ID"),
        help_text=_("Unique ID for connecting UI elements (auto-generated)")
    )

    integration_id = models.CharField(
        max_length=200,
        unique=True,
        blank=True,
        null=True,
        db_index=True,
        verbose_name=_("Integration ID"),
        help_text=_("Unique ID for integration mapping (auto-generated)")
    )

    button_name = models.CharField(
        max_length=100,
        verbose_name=_("Button Name"),
        help_text=_("Unique identifier for this button")
    )

    display_text = models.CharField(
        max_length=200,
        verbose_name=_("Display Text")
    )

    button_type = models.CharField(
        max_length=20,
        choices=BUTTON_TYPE_CHOICES,
        default='row',
        verbose_name=_("Button Type")
    )

    button_style = models.CharField(
        max_length=20,
        choices=BUTTON_STYLE_CHOICES,
        default='primary',
        verbose_name=_("Button Style")
    )

    icon = models.CharField(
        max_length=50,
        blank=True,
        verbose_name=_("Icon")
    )

    display_mode = models.CharField(
        max_length=20,
        choices=DISPLAY_MODE_CHOICES,
        default='icon_text',
        verbose_name=_("Display Mode"),
        help_text=_("How to display the button: icon with text, icon only, or text only")
    )

    # Function to execute
    function_name = models.CharField(
        max_length=100,
        verbose_name=_("Function Name"),
        help_text=_("Function name in ozelbutonolustur.py")
    )

    # Conditional display
    show_condition = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Show Condition"),
        help_text=_("JSON path condition, e.g., 'status==active'")
    )

    # Confirmation
    requires_confirmation = models.BooleanField(
        default=False,
        verbose_name=_("Requires Confirmation")
    )

    confirmation_message = models.TextField(
        blank=True,
        verbose_name=_("Confirmation Message")
    )

    order = models.IntegerField(
        default=0,
        verbose_name=_("Display Order")
    )

    # Dialog Configuration
    opens_dialog = models.BooleanField(
        default=False,
        verbose_name=_("Opens Dialog"),
        help_text=_("Whether this button opens a dialog window")
    )

    dialog_id = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_("Dialog ID"),
        help_text=_("Unique identifier for the dialog, used in ozelbutonolustur.py")
    )

    dialog_title = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Dialog Title"),
        help_text=_("Title shown in the dialog window")
    )

    dialog_columns = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Dialog Columns"),
        help_text=_("DEPRECATED: Use dialog_config instead. Array of column names to display in the dialog")
    )

    dialog_config = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Dialog Configuration"),
        help_text=_(
            "Advanced dialog configuration with field definitions. "
            "Format: {'fields': [{'name': 'field1', 'label': 'Field 1', 'type': 'text', 'required': true, ...}]}"
        )
    )

    # Dialog Filtering Configuration
    dialog_filter_enabled = models.BooleanField(
        default=False,
        verbose_name=_("Dialog Filtreleme Aktif"),
        help_text=_("Dialog açıldığında satır bazlı filtreleme yapılsın mı?")
    )

    dialog_filter_column = models.CharField(
        max_length=100,
        blank=True,
        default='',
        verbose_name=_("Dialog Filtre Kolonu"),
        help_text=_("Dialog tablosunda eşleştirilecek kolon (örn: record_id, parent_id)")
    )

    row_id_source_column = models.CharField(
        max_length=100,
        blank=True,
        default='id',
        verbose_name=_("Satır ID Kaynak Kolonu"),
        help_text=_("Tıklanan satırdan alınacak değerin kolonu (genelde 'id')")
    )

    # Date-based Dialog Filtering Configuration
    dialog_date_filter_enabled = models.BooleanField(
        default=False,
        verbose_name=_("Tarih Filtreleme Aktif"),
        help_text=_("Dialog verilerini aynı gün ile sınırla (DATE karşılaştırması)")
    )

    dialog_date_filter_column = models.CharField(
        max_length=100,
        blank=True,
        default='created_at',
        verbose_name=_("Dialog Tarih Kolonu"),
        help_text=_("Dialog tablosunda tarih karşılaştırması yapılacak kolon (örn: created_at)")
    )

    row_date_source_column = models.CharField(
        max_length=100,
        blank=True,
        default='created_at',
        verbose_name=_("Satır Tarih Kaynak Kolonu"),
        help_text=_("Kaynak satırdan alınacak tarih kolonu (örn: created_at)")
    )

    # Button Action Type (DEPRECATED - Use button_action_types instead)
    button_action_type = models.CharField(
        max_length=20,
        choices=BUTTON_ACTION_CHOICES,
        default='default',
        blank=True,
        verbose_name=_("Button Action Type (DEPRECATED)"),
        help_text=_("DEPRECATED: Use button_action_types instead. Primary action of this button")
    )

    # Button Action Types (Multiple Actions Support - NEW)
    button_action_types = models.JSONField(
        null=True,
        blank=True,
        default=list,
        verbose_name=_("Button Action Types"),
        help_text=_("Multiple actions for this button. Array of action types: ['default', 'open_dialog', 'change_status', 'confirm_dropdown']")
    )

    status_direction = models.CharField(
        max_length=10,
        choices=[('forward', 'Forward'), ('backward', 'Backward')],
        blank=True,
        null=True,
        verbose_name=_("Status Direction (DEPRECATED)"),
        help_text=_("DEPRECATED: Use target_status instead. Direction to change status")
    )

    target_status = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Target Status"),
        help_text=_("Target status value to set when button is clicked (for change_status action)")
    )

    target_column = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Target Column (DEPRECATED)"),
        help_text=_("DEPRECATED: Use status_target_column or dropdown_target_column instead")
    )

    status_target_column = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Status Target Column"),
        help_text=_("Column name for change_status action")
    )

    dropdown_target_column = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Dropdown Target Column"),
        help_text=_("Column name for confirm_dropdown action")
    )

    droplist_lock_mode = models.CharField(
        max_length=10,
        choices=[('lock', 'Kilitle'), ('unlock', 'Kilidi Aç')],
        blank=True,
        null=True,
        default='lock',
        verbose_name=_("Droplist Lock Mode"),
        help_text=_("Lock or unlock droplist (only for confirm_dropdown action)")
    )

    # PDF Configuration (for open_pdf action)
    pdf_field_name = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("PDF Field Name"),
        help_text=_("Field name that contains the PDF filename (only for open_pdf action)")
    )

    pdf_column_name = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("PDF Column Name"),
        help_text=_("Column that contains the PDF filename")
    )

    pdf_folder_path = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("PDF Folder Path"),
        help_text=_("Folder path to search for PDF files")
    )

    visibility_rules = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Visibility Rules"),
        help_text=_("Visual condition builder rules for button visibility")
    )

    # Auto Timestamp Trigger
    auto_trigger_timestamp = models.BooleanField(
        default=False,
        verbose_name=_("Auto Trigger Timestamp"),
        help_text=_("Automatically write current date/time to a column when this button is clicked")
    )

    auto_trigger_column = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Auto Trigger Column"),
        help_text=_("Column to write timestamp to (must be date/datetime/time type)")
    )

    auto_trigger_format = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        default='%d/%m/%Y %H:%M:%S',
        verbose_name=_("Auto Trigger Format"),
        help_text=_("Date/time format for auto trigger (Python strftime format)")
    )

    # Delete Operation Configuration (for delete_record action)
    delete_mode = models.CharField(
        max_length=20,
        choices=[
            ('hard', 'Hard Delete - Permanently delete record'),
            ('soft', 'Soft Delete - Mark as deleted'),
            ('snapshot', 'Snapshot & Delete - Save copy then delete'),
        ],
        blank=True,
        null=True,
        default='hard',
        verbose_name=_("Delete Mode"),
        help_text=_("Type of delete operation (only for delete_record action)")
    )

    snapshot_target_table = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name=_("Snapshot Target Table"),
        help_text=_("Table name to store deleted record snapshot (for snapshot mode)")
    )

    snapshot_columns = models.JSONField(
        blank=True,
        null=True,
        default=list,
        verbose_name=_("Snapshot Columns"),
        help_text=_("List of column names to include in snapshot (for snapshot mode)")
    )

    # Dialog Relationship - For auto-created dialog buttons
    related_dialog = models.ForeignKey(
        'DialogMetadata',
        on_delete=models.CASCADE,
        related_name='auto_buttons',
        null=True,
        blank=True,
        verbose_name=_("Related Dialog"),
        help_text=_("Dialog that this button belongs to (for auto-created Save/Delete buttons)")
    )

    # Action Type - New field for button actions
    action_type = models.CharField(
        max_length=50,
        blank=True,
        null=True,
        verbose_name=_("Action Type"),
        help_text=_("Type of action: save_record, delete_record, custom, etc.")
    )

    icon_class = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Icon Class"),
        help_text=_("CSS icon class (e.g., 'save', 'trash-2', 'edit')")
    )

    show_in_detail_row = models.BooleanField(
        default=True,
        verbose_name=_("Show in Detail Row"),
        help_text=_("Show button in table detail/row actions")
    )

    show_in_table_header = models.BooleanField(
        default=False,
        verbose_name=_("Show in Table Header"),
        help_text=_("Show button in table header (for bulk/general actions)")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'button_metadata'
        verbose_name = _("Button Metadata")
        verbose_name_plural = _("Button Metadata")
        ordering = ['table', 'order', 'id']
        # Note: unique_together with nullable field (table) may allow multiple NULL values
        # For dialog buttons (table=NULL), uniqueness is enforced by button_name + related_dialog

    def save(self, *args, **kwargs):
        # Auto-generate ui_id if not set
        if not self.ui_id:
            # For dialog buttons (table=NULL), use data_table or DIALOG prefix
            if self.table:
                self.ui_id = f"BTN_{self.table.table_name}_{self.button_name}"
            elif self.data_table:
                self.ui_id = f"BTN_DIALOG_{self.data_table.table_name}_{self.button_name}"
            else:
                self.ui_id = f"BTN_DIALOG_{self.button_name}"

        # Auto-generate integration_id if not set
        if not self.integration_id:
            if self.table:
                self.integration_id = f"BTN_{self.table.table_name}_{self.button_name}_{self.button_type}".upper()
            elif self.data_table:
                self.integration_id = f"BTN_DIALOG_{self.data_table.table_name}_{self.button_name}_{self.button_type}".upper()
            else:
                self.integration_id = f"BTN_DIALOG_{self.button_name}_{self.button_type}".upper()

        super().save(*args, **kwargs)

    def __str__(self):
        if self.table:
            return f"{self.table.table_name}.{self.button_name}"
        elif self.data_table:
            return f"DIALOG({self.data_table.table_name}).{self.button_name}"
        else:
            return f"DIALOG.{self.button_name}"


class DialogMetadata(models.Model):
    """
    Defines reusable dialog/modal configurations.
    Dialogs can be triggered by buttons or other UI elements.
    """

    dialog_name = models.CharField(
        max_length=100,
        unique=True,
        verbose_name=_("Dialog Name"),
        help_text=_("Unique identifier for this dialog")
    )

    integration_id = models.CharField(
        max_length=200,
        unique=True,
        blank=True,
        null=True,
        db_index=True,
        verbose_name=_("Integration ID"),
        help_text=_("Unique ID for integration mapping (auto-generated: DLG_{dialog_name})")
    )

    table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='dialogs',
        null=True,
        blank=True,
        verbose_name=_("Table"),
        help_text=_("Optional: Associate dialog with a specific table (parent table)")
    )

    own_table_name = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Own Table Name"),
        help_text=_("Dialog'un kendi veri tablosu (auto-generated: {dialog_name}_data)")
    )

    # Linked Table - For new dialog architecture
    linked_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.SET_NULL,
        related_name='linked_dialogs',
        null=True,
        blank=True,
        verbose_name=_("Linked Table"),
        help_text=_("Connect dialog to an existing table (new architecture). If set, fields will be ignored.")
    )

    title = models.CharField(
        max_length=200,
        verbose_name=_("Dialog Title")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description")
    )

    # Dialog Configuration
    dialog_type = models.CharField(
        max_length=20,
        choices=[
            ('modal', 'Modal'),
            ('drawer', 'Drawer/Sidebar'),
            ('fullscreen', 'Fullscreen'),
            ('custom', 'Custom'),
        ],
        default='modal',
        verbose_name=_("Dialog Type")
    )

    width = models.CharField(
        max_length=20,
        blank=True,
        default='md',
        verbose_name=_("Width"),
        help_text=_("Dialog width: sm, md, lg, xl, full")
    )

    height = models.CharField(
        max_length=20,
        blank=True,
        verbose_name=_("Height"),
        help_text=_("Dialog height: auto, sm, md, lg, xl, full")
    )

    # Fields Configuration
    fields = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Fields"),
        help_text=_(
            "Array of field definitions for the dialog. "
            "Format: [{'name': 'field1', 'label': 'Field 1', 'type': 'text', 'required': true, ...}]"
        )
    )

    # Actions/Buttons in Dialog
    actions = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Dialog Actions"),
        help_text=_(
            "Array of action buttons in the dialog. "
            "Format: [{'label': 'Save', 'type': 'primary', 'action': 'submit'}, ...]"
        )
    )

    # Behavior
    closable = models.BooleanField(
        default=True,
        verbose_name=_("Closable"),
        help_text=_("Can the dialog be closed by user?")
    )

    close_on_backdrop = models.BooleanField(
        default=True,
        verbose_name=_("Close on Backdrop Click")
    )

    show_close_button = models.BooleanField(
        default=True,
        verbose_name=_("Show Close Button")
    )

    # Function to execute on submit
    submit_function = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Submit Function"),
        help_text=_("Python function to execute when dialog is submitted")
    )

    # Validation
    validation_rules = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Validation Rules"),
        help_text=_("Validation rules for dialog fields")
    )

    # Styling
    custom_class = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Custom CSS Class")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active")
    )

    # Row Detail Dialog Flag
    is_row_detail_dialog = models.BooleanField(
        default=False,
        verbose_name=_("Is Row Detail Dialog"),
        help_text=_("If true, this dialog will be shown when clicking table rows")
    )

    # Record Display Limit
    display_days_limit = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Kayıt Gösterim Süresi (Gün)"),
        help_text=_("Kaç günlük kayıtlar gösterilsin? (örn: 5 = son 5 gün). Boş bırakılırsa tüm kayıtlar gösterilir.")
    )

    # Matching Rules for Dialog Record Linking
    matching_rules = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Matching Rules"),
        help_text=_(
            "Rules for matching dialog records with source records. "
            "Format: {'source_table': 'records', 'target_table': 'detaylar', 'rules': [...], 'min_score': 70}"
        )
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dialog_metadata'
        verbose_name = _("Dialog Metadata")
        verbose_name_plural = _("Dialog Metadata")
        ordering = ['dialog_name']

    def save(self, *args, **kwargs):
        # Auto-generate integration_id if not set
        if not self.integration_id:
            self.integration_id = f"DLG_{self.dialog_name.upper()}"

        # Save dialog first
        super().save(*args, **kwargs)

        # Auto-create Save and Delete buttons for the dialog
        self._create_dialog_buttons()

    def _create_dialog_buttons(self):
        """
        Automatically create Save and Delete buttons for the dialog.
        These buttons will appear in the Dialog Buttons tab and can be customized.
        """
        # Determine which table to use
        target_table = self.linked_table or self.table

        if not target_table:
            # No table linked, skip button creation
            return

        # Create Save button if it doesn't exist
        save_button_name = f"save_{self.dialog_name}"
        if not ButtonMetadata.objects.filter(
            button_name=save_button_name,
            table=target_table
        ).exists():
            ButtonMetadata.objects.create(
                table=target_table,
                data_table=target_table,
                button_name=save_button_name,
                display_text="Kaydet",
                button_type='dialog_button',
                action_type='save_record',
                button_style='success',
                icon_class='save',
                icon='save',  # Also set icon field
                function_name='save_dialog_record',  # Required field
                display_mode='icon_text',
                show_in_detail_row=False,
                show_in_table_header=False,
                order=1,
                related_dialog=self  # Link to this dialog
            )

        # Create Delete button if it doesn't exist
        delete_button_name = f"delete_{self.dialog_name}"
        if not ButtonMetadata.objects.filter(
            button_name=delete_button_name,
            table=target_table
        ).exists():
            ButtonMetadata.objects.create(
                table=target_table,
                data_table=target_table,
                button_name=delete_button_name,
                display_text="Sil",
                button_type='dialog_button',
                action_type='delete_record',
                button_style='danger',
                icon_class='trash-2',
                icon='trash-2',  # Also set icon field
                function_name='delete_dialog_record',  # Required field
                display_mode='icon_text',
                show_in_detail_row=False,
                show_in_table_header=False,
                order=2,
                related_dialog=self  # Link to this dialog
            )

    def __str__(self):
        return self.dialog_name


class DialogRecordMatch(models.Model):
    """
    Stores matches between source records and dialog detail records
    Used for intelligent record linking based on matching criteria
    """

    STATUS_CHOICES = [
        ('matched', _('Matched')),
        ('pending', _('Pending')),
        ('failed', _('Failed')),
        ('manual', _('Manual')),
    ]

    # Source Record (Ana Kayıt)
    source_table_name = models.CharField(
        max_length=100,
        verbose_name=_("Source Table Name")
    )
    source_record_id = models.IntegerField(
        verbose_name=_("Source Record ID")
    )

    # Target Record (Detay Kayıt)
    dialog = models.ForeignKey(
        DialogMetadata,
        on_delete=models.CASCADE,
        related_name='matches',
        verbose_name=_("Dialog")
    )
    target_table_name = models.CharField(
        max_length=100,
        verbose_name=_("Target Table Name")
    )
    target_record_id = models.IntegerField(
        verbose_name=_("Target Record ID")
    )

    # Matching Information
    match_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        verbose_name=_("Match Score"),
        help_text=_("Score from 0-100 indicating match quality")
    )
    match_criteria = models.JSONField(
        verbose_name=_("Match Criteria"),
        help_text=_("Which criteria were used for matching")
    )
    matched_fields = models.JSONField(
        verbose_name=_("Matched Fields"),
        help_text=_("Field values that matched")
    )

    # Status and Priority
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='matched',
        verbose_name=_("Status")
    )
    is_primary = models.BooleanField(
        default=True,
        verbose_name=_("Is Primary Match"),
        help_text=_("Is this the primary match if multiple matches exist?")
    )

    # Metadata
    matched_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_("Matched At")
    )
    matched_by = models.CharField(
        max_length=20,
        default='auto',
        verbose_name=_("Matched By"),
        help_text=_("'auto', 'manual', 'retroactive', 'integration'")
    )
    is_valid = models.BooleanField(
        default=True,
        verbose_name=_("Is Valid")
    )
    invalidated_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Invalidated At")
    )
    invalidation_reason = models.CharField(
        max_length=255,
        null=True,
        blank=True,
        verbose_name=_("Invalidation Reason")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dialog_record_matches'
        verbose_name = _("Dialog Record Match")
        verbose_name_plural = _("Dialog Record Matches")
        ordering = ['-matched_at', '-match_score']
        indexes = [
            models.Index(fields=['source_table_name', 'source_record_id'], name='idx_drm_source'),
            models.Index(fields=['target_table_name', 'target_record_id'], name='idx_drm_target'),
            models.Index(fields=['dialog', 'is_valid'], name='idx_drm_dialog'),
            models.Index(fields=['match_score'], name='idx_drm_score'),
            models.Index(fields=['status', 'matched_at'], name='idx_drm_status'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['dialog', 'source_record_id', 'target_record_id', 'is_valid'],
                condition=models.Q(is_valid=True),
                name='unique_valid_match'
            ),
        ]

    def __str__(self):
        return f"Match: {self.source_table_name}#{self.source_record_id} → {self.target_table_name}#{self.target_record_id} ({self.match_score}%)"


class PermissionMetadata(models.Model):
    """
    Defines user/role permissions for tables and actions.
    """

    PERMISSION_TYPE_CHOICES = [
        ('view', 'View'),
        ('create', 'Create'),
        ('edit', 'Edit'),
        ('delete', 'Delete'),
        ('export', 'Export'),
        ('custom', 'Custom Action'),
    ]

    table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='permissions',
        verbose_name=_("Table")
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        verbose_name=_("User")
    )

    role_name = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_("Role Name"),
        help_text=_("Role identifier (alternative to user)")
    )

    permission_type = models.CharField(
        max_length=20,
        choices=PERMISSION_TYPE_CHOICES,
        verbose_name=_("Permission Type")
    )

    button = models.ForeignKey(
        ButtonMetadata,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        verbose_name=_("Button"),
        help_text=_("For custom action permissions")
    )

    is_granted = models.BooleanField(
        default=True,
        verbose_name=_("Is Granted")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'permission_metadata'
        verbose_name = _("Permission Metadata")
        verbose_name_plural = _("Permission Metadata")

    def __str__(self):
        target = self.user.username if self.user else self.role_name
        return f"{self.table.table_name}.{self.permission_type} -> {target}"


class ActionMapping(models.Model):
    """
    Defines reactive mappings between UI elements (buttons, inputs, columns).
    When source_id triggers, target_id receives the action.
    """

    ACTION_TYPE_CHOICES = [
        # Visual Commands
        ('open', 'Open'),
        ('close', 'Close'),
        ('show', 'Show'),
        ('hide', 'Hide'),
        ('toggle', 'Toggle'),

        # Data Commands
        ('set_value', 'Set Value'),
        ('get_value', 'Get Value'),
        ('refresh', 'Refresh Data'),
        ('submit', 'Submit Form'),
        ('clear', 'Clear Data'),

        # Logical Commands
        ('calculate', 'Calculate'),
        ('validate', 'Validate'),
        ('trigger_function', 'Trigger Function'),
        ('conditional', 'Conditional Action'),
    ]

    # Source: What triggers the action
    source_id = models.CharField(
        max_length=200,
        db_index=True,
        verbose_name=_("Source ID"),
        help_text=_("UI ID that triggers the action (e.g., BTN_table_save, COL_table_price)")
    )

    source_event = models.CharField(
        max_length=50,
        default='click',
        verbose_name=_("Source Event"),
        help_text=_("Event type: click, change, blur, focus, load")
    )

    # Target: What receives the action
    target_id = models.CharField(
        max_length=200,
        db_index=True,
        verbose_name=_("Target ID"),
        help_text=_("UI ID that receives the action")
    )

    action_type = models.CharField(
        max_length=50,
        choices=ACTION_TYPE_CHOICES,
        verbose_name=_("Action Type")
    )

    # Action Configuration
    action_config = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Action Configuration"),
        help_text=_(
            "Additional parameters for the action. "
            "Examples: "
            "{'value': 'some_value'}, "
            "{'animation': 'fade', 'duration': 300}, "
            "{'function_name': 'calculate_total'}"
        )
    )

    # Conditional Execution
    condition = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Condition"),
        help_text=_("Optional condition for action execution (e.g., 'value > 100')")
    )

    # Execution Order
    order = models.IntegerField(
        default=0,
        verbose_name=_("Execution Order"),
        help_text=_("When multiple actions are triggered, execute in this order")
    )

    # Debounce/Throttle
    debounce_ms = models.IntegerField(
        default=0,
        verbose_name=_("Debounce (ms)"),
        help_text=_("Delay action execution to prevent rapid firing")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'action_mapping'
        verbose_name = _("Action Mapping")
        verbose_name_plural = _("Action Mappings")
        ordering = ['source_id', 'order']
        indexes = [
            models.Index(fields=['source_id', 'source_event']),
            models.Index(fields=['target_id']),
        ]

    def __str__(self):
        return f"{self.source_id} ({self.source_event}) → {self.target_id} [{self.action_type}]"


class CalculationRule(models.Model):
    """
    Defines calculation rules for reactive computation.
    Supports mathematical operations between multiple UI IDs.
    """

    OPERATOR_CHOICES = [
        ('add', 'Addition (+)'),
        ('subtract', 'Subtraction (-)'),
        ('multiply', 'Multiplication (*)'),
        ('divide', 'Division (/)'),
        ('power', 'Power (**)'),
        ('modulo', 'Modulo (%)'),
        ('custom', 'Custom Expression'),
    ]

    rule_name = models.CharField(
        max_length=100,
        unique=True,
        verbose_name=_("Rule Name"),
        help_text=_("Unique name for this calculation rule")
    )

    # Target: Where the result goes
    target_id = models.CharField(
        max_length=200,
        db_index=True,
        verbose_name=_("Target ID"),
        help_text=_("UI ID that receives the calculation result")
    )

    # Operands: Source IDs or static values
    operands = models.JSONField(
        verbose_name=_("Operands"),
        help_text=_(
            "List of operands: UI IDs or static values. "
            "Example: ['COL_table_price', 'COL_table_quantity', 0.18]"
        )
    )

    operator = models.CharField(
        max_length=20,
        choices=OPERATOR_CHOICES,
        verbose_name=_("Operator")
    )

    # For custom expressions
    expression = models.TextField(
        blank=True,
        verbose_name=_("Custom Expression"),
        help_text=_(
            "Python expression for complex calculations. "
            "Use {ID} as placeholders. Example: '({COL_price} * {COL_qty}) * (1 + {VAT_RATE})'"
        )
    )

    # Result formatting
    decimal_places = models.IntegerField(
        default=2,
        verbose_name=_("Decimal Places"),
        help_text=_("Round result to this many decimal places")
    )

    # Auto-recalculate on change
    auto_calculate = models.BooleanField(
        default=True,
        verbose_name=_("Auto Calculate"),
        help_text=_("Automatically recalculate when any operand changes")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'calculation_rule'
        verbose_name = _("Calculation Rule")
        verbose_name_plural = _("Calculation Rules")

    def __str__(self):
        return f"{self.rule_name}: {self.operands} → {self.target_id}"


class ConditionalRule(models.Model):
    """
    Defines conditional logic for reactive actions.
    IF condition THEN action ELSE alternative_action
    """

    CONDITION_TYPE_CHOICES = [
        ('equals', 'Equals (==)'),
        ('not_equals', 'Not Equals (!=)'),
        ('greater', 'Greater Than (>)'),
        ('greater_equal', 'Greater or Equal (>=)'),
        ('less', 'Less Than (<)'),
        ('less_equal', 'Less or Equal (<=)'),
        ('contains', 'Contains'),
        ('not_contains', 'Not Contains'),
        ('is_empty', 'Is Empty'),
        ('is_not_empty', 'Is Not Empty'),
        ('custom', 'Custom Expression'),
    ]

    rule_name = models.CharField(
        max_length=100,
        unique=True,
        verbose_name=_("Rule Name")
    )

    # Condition
    condition_id = models.CharField(
        max_length=200,
        db_index=True,
        verbose_name=_("Condition ID"),
        help_text=_("UI ID to evaluate")
    )

    condition_type = models.CharField(
        max_length=20,
        choices=CONDITION_TYPE_CHOICES,
        verbose_name=_("Condition Type")
    )

    condition_value = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Condition Value"),
        help_text=_("Value to compare against (can be static or another UI ID)")
    )

    # For complex conditions
    custom_condition = models.TextField(
        blank=True,
        verbose_name=_("Custom Condition"),
        help_text=_("Python expression for complex conditions. Use {ID} placeholders.")
    )

    # Actions
    then_action_mapping = models.ForeignKey(
        ActionMapping,
        on_delete=models.CASCADE,
        related_name='conditional_then',
        null=True,
        blank=True,
        verbose_name=_("THEN Action")
    )

    else_action_mapping = models.ForeignKey(
        ActionMapping,
        on_delete=models.CASCADE,
        related_name='conditional_else',
        null=True,
        blank=True,
        verbose_name=_("ELSE Action")
    )

    # Alternative: Direct action configs
    then_action_config = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("THEN Action Config"),
        help_text=_("Action configuration if condition is true")
    )

    else_action_config = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("ELSE Action Config"),
        help_text=_("Action configuration if condition is false")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'conditional_rule'
        verbose_name = _("Conditional Rule")
        verbose_name_plural = _("Conditional Rules")

    def __str__(self):
        return f"{self.rule_name}: IF {self.condition_id} {self.condition_type} {self.condition_value}"


class ActionLog(models.Model):
    """
    Logs all reactive actions for debugging and audit trail.
    """

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name='metadata_action_logs',
        verbose_name=_("User")
    )

    source_id = models.CharField(
        max_length=200,
        db_index=True,
        verbose_name=_("Source ID")
    )

    target_id = models.CharField(
        max_length=200,
        verbose_name=_("Target ID")
    )

    action_type = models.CharField(
        max_length=50,
        verbose_name=_("Action Type")
    )

    action_mapping = models.ForeignKey(
        ActionMapping,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name=_("Action Mapping")
    )

    input_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Input Data"),
        help_text=_("Data that triggered the action")
    )

    output_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Output Data"),
        help_text=_("Result of the action")
    )

    execution_time_ms = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Execution Time (ms)")
    )

    success = models.BooleanField(
        default=True,
        verbose_name=_("Success")
    )

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'action_log'
        verbose_name = _("Action Log")
        verbose_name_plural = _("Action Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at', 'user']),
            models.Index(fields=['source_id', '-created_at']),
        ]

    def __str__(self):
        status = "✓" if self.success else "✗"
        return f"{status} {self.source_id} → {self.target_id} @ {self.created_at}"


class ErrorLog(models.Model):
    """
    Logs errors for user-friendly messages and admin debugging.
    """

    SEVERITY_CHOICES = [
        ('info', 'Info'),
        ('warning', 'Warning'),
        ('error', 'Error'),
        ('critical', 'Critical'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name='metadata_error_logs',
        verbose_name=_("User")
    )

    severity = models.CharField(
        max_length=20,
        choices=SEVERITY_CHOICES,
        default='error',
        verbose_name=_("Severity")
    )

    # Context
    page_id = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Page ID")
    )

    action_id = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Action ID")
    )

    source_id = models.CharField(
        max_length=200,
        blank=True,
        db_index=True,
        verbose_name=_("Source ID")
    )

    # Error Details
    error_message = models.TextField(
        verbose_name=_("Error Message"),
        help_text=_("User-friendly error message")
    )

    error_type = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_("Error Type"),
        help_text=_("Python exception type")
    )

    stack_trace = models.TextField(
        blank=True,
        verbose_name=_("Stack Trace"),
        help_text=_("Full traceback for admin debugging")
    )

    # Request Context
    request_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Request Data")
    )

    # Resolution
    is_resolved = models.BooleanField(
        default=False,
        verbose_name=_("Is Resolved")
    )

    resolved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='metadata_resolved_errors',
        verbose_name=_("Resolved By")
    )

    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Resolved At")
    )

    notes = models.TextField(
        blank=True,
        verbose_name=_("Admin Notes")
    )

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'error_log'
        verbose_name = _("Error Log")
        verbose_name_plural = _("Error Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at', 'severity']),
            models.Index(fields=['user', '-created_at']),
        ]

    def __str__(self):
        return f"[{self.severity.upper()}] {self.error_message[:50]} @ {self.created_at}"


class Integration(models.Model):
    """
    Defines data integrations for table columns or dialog fields.
    Integrations can fetch data from external sources (JSON or Python functions)
    and automatically populate fields with row-level isolation.
    """

    INTEGRATION_TARGET_CHOICES = [
        ('table', 'Table Column'),
        ('dialog', 'Dialog Field'),
    ]

    INTEGRATION_METHOD_CHOICES = [
        ('json', 'JSON Data'),
        ('python_function', 'Python Function'),
    ]

    name = models.CharField(
        max_length=200,
        verbose_name=_("Integration Name"),
        help_text=_("Descriptive name for this integration")
    )

    # Target: What receives the integrated data
    target_type = models.CharField(
        max_length=20,
        choices=INTEGRATION_TARGET_CHOICES,
        verbose_name=_("Target Type"),
        help_text=_("Whether this integration targets a table column or dialog field")
    )

    target_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='integrations',
        verbose_name=_("Target Table"),
        help_text=_("Table that contains the target column")
    )

    target_dialog = models.ForeignKey(
        DialogMetadata,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='integrations',
        verbose_name=_("Target Dialog"),
        help_text=_("Dialog that contains the target field")
    )

    column_field_name = models.CharField(
        max_length=100,
        verbose_name=_("Column/Field Name"),
        help_text=_("Name of the column (for tables) or field (for dialogs) that receives data")
    )

    # Integration Method
    method = models.CharField(
        max_length=20,
        choices=INTEGRATION_METHOD_CHOICES,
        verbose_name=_("Integration Method"),
        help_text=_("How to fetch the data: from JSON or Python function")
    )

    # For Python Function method
    function_name = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Python Function Name"),
        help_text=_("Function name from kolonentegrasyonlari.py (e.g., get_iot_temperature_with_integration_id)")
    )

    # For JSON method - İKİ YÖNTEM DESTEĞİ
    json_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("JSON Data (Inline)"),
        help_text=_("Buraya direkt JSON yazabilirsiniz. Örn: {'1': {'value': 'veri1'}, '2': {'value': 'veri2'}}")
    )

    json_file_path = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("JSON Dosya Yolu"),
        help_text=_("Harici JSON dosya yolu. Örn: 'integration_data/test_kolon6.json'. "
                   "Not: json_file_path varsa önce o okunur, yoksa json_data kullanılır.")
    )

    key_path = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Key Path"),
        help_text=_("Path to extract value from JSON/function response (e.g., 'data.temperature' or 'result.value')")
    )

    # Execution Configuration
    TRIGGER_CHOICES = [
        ('on_load', 'On Record Load'),
        ('on_create', 'On Record Create'),
        ('on_update', 'On Record Update'),
        ('on_save', 'On Record Save (Create or Update)'),
        ('on_field_change', 'On Specific Field Change'),
        ('on_interval', 'On Time Interval'),
        ('manual', 'Manual Trigger Only'),
    ]

    trigger = models.CharField(
        max_length=20,
        choices=TRIGGER_CHOICES,
        default='on_load',
        verbose_name=_("Trigger"),
        help_text=_("When should this integration execute?")
    )

    trigger_field = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Trigger Field"),
        help_text=_("For 'on_field_change' trigger: which field change triggers the integration")
    )

    refresh_interval = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Refresh Interval (seconds)"),
        help_text=_("For 'on_interval' trigger: how often to refresh data (in seconds)")
    )

    # Row-level Data Isolation
    use_row_context = models.BooleanField(
        default=True,
        verbose_name=_("Use Row Context"),
        help_text=_("Pass row ID and row data to function to prevent data mixing between rows")
    )

    context_id_field = models.CharField(
        max_length=100,
        default='id',
        verbose_name=_("Context ID Field"),
        help_text=_("Which field to use as row identifier (default: 'id')")
    )

    # Behavior
    overwrite_existing = models.BooleanField(
        default=True,
        verbose_name=_("Overwrite Existing Data"),
        help_text=_("If false, only populate empty fields")
    )

    cache_duration = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Cache Duration (seconds)"),
        help_text=_("Cache integration results for this many seconds (0 = no cache)")
    )

    # Record Filtering - HANGI KAYITLARA UYGULANACAK?
    record_filter = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Kayıt Filtresi"),
        help_text=_("Hangi kayıtlara uygulanacak? Örn: {'id': 5} veya {'status': 'active'} veya {'id__in': [1,2,3]}. Boş bırakılırsa tüm kayıtlara uygulanır.")
    )

    apply_to_existing_records = models.BooleanField(
        default=True,
        verbose_name=_("Mevcut Kayıtlara Uygula"),
        help_text=_("Periodic execution sırasında mevcut kayıtlara da uygulanacak mı?")
    )

    apply_to_new_records = models.BooleanField(
        default=True,
        verbose_name=_("Yeni Kayıtlara Uygula"),
        help_text=_("Yeni kayıt oluşturulduğunda (on_create/on_save trigger) uygulanacak mı?")
    )

    # Error Handling
    on_error = models.CharField(
        max_length=20,
        choices=[
            ('skip', 'Skip and Continue'),
            ('retry', 'Retry'),
            ('use_default', 'Use Default Value'),
            ('raise', 'Raise Error'),
        ],
        default='skip',
        verbose_name=_("On Error"),
        help_text=_("What to do if integration fails")
    )

    error_default_value = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Error Default Value"),
        help_text=_("Value to use if integration fails and on_error='use_default'")
    )

    retry_count = models.IntegerField(
        default=3,
        verbose_name=_("Retry Count"),
        help_text=_("Number of retries if on_error='retry'")
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active")
    )

    last_execution = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Last Execution"),
        help_text=_("When this integration last executed successfully")
    )

    last_error = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Last Error"),
        help_text=_("Last error message if integration failed")
    )

    execution_count = models.IntegerField(
        default=0,
        verbose_name=_("Execution Count"),
        help_text=_("Total number of times this integration has executed")
    )

    error_count = models.IntegerField(
        default=0,
        verbose_name=_("Error Count"),
        help_text=_("Total number of errors encountered")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'integration'
        verbose_name = _("Integration")
        verbose_name_plural = _("Integrations")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['target_type', 'is_active']),
            models.Index(fields=['trigger', 'is_active']),
        ]

    def __str__(self):
        target = f"{self.target_table.display_name if self.target_table else self.target_dialog.dialog_name}"
        return f"{self.name} → {target}.{self.column_field_name}"

    def clear_integration_data(self):
        """
        Clear all data that was written by this integration.
        Sets the target column to NULL for all records.
        """
        if self.target_type == 'table' and self.target_table and self.column_field_name:
            from django.db import connections

            table_name = self.target_table.table_name
            db_alias = self.target_table.database_alias

            try:
                with connections[db_alias].cursor() as cursor:
                    # Clear the column for all records
                    cursor.execute(
                        f'UPDATE {table_name} SET {self.column_field_name} = NULL'
                    )
                    affected = cursor.rowcount

                import logging
                logger = logging.getLogger(__name__)
                logger.info(f"🧹 Cleared integration data: {self.name} ({affected} records)")

            except Exception as e:
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"❌ Failed to clear integration data for {self.name}: {e}")

    def execute_integration_now(self):
        """
        Execute this integration immediately for all applicable records.
        Called when integration is created or activated.
        """
        if self.target_type == 'table' and self.target_table and self.column_field_name:
            import logging
            logger = logging.getLogger(__name__)

            try:
                # Import here to avoid circular imports
                from apps.metadata.tasks import execute_table_integration

                logger.info(f"⚡ Executing integration immediately: {self.name}")
                updated = execute_table_integration(self)
                logger.info(f"✅ Integration executed: {updated} records updated")

            except Exception as e:
                logger.error(f"❌ Failed to execute integration {self.name}: {e}")

    def save(self, *args, **kwargs):
        """
        Override save to:
        - Execute integration when created or activated
        - Clear data when deactivated
        """
        is_new = not self.pk
        should_execute = False
        should_clear = False

        # Check if this is an update (not a new object)
        if not is_new:
            try:
                old_instance = Integration.objects.get(pk=self.pk)

                # If integration is being deactivated, clear its data
                if old_instance.is_active and not self.is_active:
                    should_clear = True

                # If integration is being activated, execute it
                elif not old_instance.is_active and self.is_active:
                    should_execute = True

            except Integration.DoesNotExist:
                pass
        else:
            # New integration - execute if active
            if self.is_active:
                should_execute = True

        # Save first
        super().save(*args, **kwargs)

        # Then execute or clear (after save so self.pk exists)
        if should_clear:
            self.clear_integration_data()
        elif should_execute:
            self.execute_integration_now()

    def delete(self, *args, **kwargs):
        """
        Override delete to clear data before deleting the integration.
        """
        import logging
        logger = logging.getLogger(__name__)

        # Clear integration data before deleting (but don't fail if it errors)
        try:
            logger.info(f"🗑️ Deleting integration: {self.name}")
            self.clear_integration_data()
            logger.info(f"✅ Integration data cleared: {self.name}")
        except Exception as e:
            logger.warning(f"⚠️ Could not clear integration data for {self.name}: {e}")

        super().delete(*args, **kwargs)
        logger.info(f"✅ Integration deleted: {self.name}")


class AppCustomization(models.Model):
    """
    Singleton model to store app customization settings.
    Only one instance should exist.
    """
    app_name = models.CharField(
        max_length=100,
        default='MegaYapı',
        verbose_name=_("Application Name"),
        help_text=_("Main application name displayed in header")
    )
    app_subtitle = models.CharField(
        max_length=200,
        default='Dynamic Application Engine',
        verbose_name=_("Application Subtitle"),
        help_text=_("Subtitle displayed below app name")
    )
    version_text = models.CharField(
        max_length=50,
        default='v1.0.0 Beta',
        verbose_name=_("Version Text"),
        help_text=_("Version text displayed in sidebar footer")
    )
    footer_text = models.CharField(
        max_length=100,
        default='Metadata Engine',
        verbose_name=_("Footer Text"),
        help_text=_("Footer text displayed in sidebar")
    )
    browser_title = models.CharField(
        max_length=100,
        default='MegaYapı',
        verbose_name=_("Browser Title"),
        help_text=_("Title displayed in browser tab")
    )
    login_title = models.CharField(
        max_length=100,
        default='MegaYapı',
        verbose_name=_("Login Page Title"),
        help_text=_("Main title displayed on login page")
    )
    login_subtitle = models.CharField(
        max_length=200,
        default='Hoş Geldiniz',
        verbose_name=_("Login Page Subtitle"),
        help_text=_("Subtitle displayed on login page")
    )

    # === Visual Customization ===

    # Sidebar Sizes
    sidebar_button_size = models.IntegerField(
        default=56,
        verbose_name=_("Sidebar Button Size (px)"),
        help_text=_("Height of sidebar buttons in pixels (default: 56)")
    )
    sidebar_icon_size = models.IntegerField(
        default=20,
        verbose_name=_("Sidebar Icon Size (px)"),
        help_text=_("Icon size inside sidebar buttons in pixels (default: 20)")
    )

    # Header Logo
    header_logo_size = models.IntegerField(
        default=36,
        verbose_name=_("Header Logo Size (px)"),
        help_text=_("Header logo container size in pixels (default: 36)")
    )
    header_logo_image = models.ImageField(
        upload_to='customization/',
        null=True, blank=True,
        verbose_name=_("Header Logo Image"),
        help_text=_("Custom image for header logo (replaces default icon)")
    )

    # Sidebar Custom Icon Images
    sidebar_home_image = models.ImageField(
        upload_to='customization/icons/',
        null=True, blank=True,
        verbose_name=_("Dashboard Icon Image")
    )
    sidebar_yonetim_image = models.ImageField(
        upload_to='customization/icons/',
        null=True, blank=True,
        verbose_name=_("Yönetim Icon Image")
    )
    sidebar_sistem_image = models.ImageField(
        upload_to='customization/icons/',
        null=True, blank=True,
        verbose_name=_("Sistem Icon Image")
    )
    sidebar_sayfalarim_image = models.ImageField(
        upload_to='customization/icons/',
        null=True, blank=True,
        verbose_name=_("Sayfalarım Icon Image")
    )

    # Color Configuration (JSON for flexibility)
    theme_colors = models.JSONField(
        default=dict, blank=True,
        verbose_name=_("Theme Colors"),
        help_text=_("JSON color config for sidebar and header gradients")
    )

    # Email/SMTP Configuration
    email_backend = models.CharField(
        max_length=20,
        choices=[
            ('console', 'Console (Development - emails printed to terminal)'),
            ('smtp', 'SMTP (Production - real emails sent)'),
        ],
        default='console',
        verbose_name=_("Email Backend"),
        help_text=_("Console for development, SMTP for production")
    )
    email_host = models.CharField(
        max_length=200,
        default='smtp.gmail.com',
        blank=True,
        verbose_name=_("SMTP Host"),
        help_text=_("SMTP server address (e.g., smtp.gmail.com)")
    )
    email_port = models.IntegerField(
        default=587,
        verbose_name=_("SMTP Port"),
        help_text=_("SMTP server port (587 for TLS, 465 for SSL)")
    )
    email_use_tls = models.BooleanField(
        default=True,
        verbose_name=_("Use TLS"),
        help_text=_("Enable TLS encryption (recommended)")
    )
    email_host_user = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("SMTP Username"),
        help_text=_("Email address or username for SMTP authentication")
    )
    email_host_password = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("SMTP Password"),
        help_text=_("Password or app-specific password for SMTP authentication")
    )
    default_from_email = models.EmailField(
        default='noreply@megayapi.com',
        verbose_name=_("Default From Email"),
        help_text=_("Default sender email address")
    )

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'app_customization'
        verbose_name = _("App Customization")
        verbose_name_plural = _("App Customization")

    def __str__(self):
        return f"App Customization - {self.app_name}"

    def save(self, *args, **kwargs):
        """Ensure only one instance exists (singleton pattern)"""
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def get_settings(cls):
        """Get or create the singleton settings instance"""
        obj, created = cls.objects.get_or_create(pk=1)
        return obj


class RowMetadata(models.Model):
    """
    Stores metadata for individual rows in dynamic tables.
    Used to track state like confirmed droplists, locked fields, etc.
    """
    table_name = models.CharField(
        max_length=100,
        db_index=True,
        verbose_name=_("Table Name"),
        help_text=_("Name of the table this metadata belongs to")
    )

    row_id = models.IntegerField(
        db_index=True,
        verbose_name=_("Row ID"),
        help_text=_("ID of the row in the table")
    )

    metadata = models.JSONField(
        default=dict,
        verbose_name=_("Metadata"),
        help_text=_("JSON metadata for the row (e.g., confirmed_droplists: {column_name: true})")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'row_metadata'
        verbose_name = _("Row Metadata")
        verbose_name_plural = _("Row Metadata")
        unique_together = [['table_name', 'row_id']]
        indexes = [
            models.Index(fields=['table_name', 'row_id']),
        ]

    def __str__(self):
        return f"Metadata for {self.table_name} row {self.row_id}"


class SharedTableGroup(models.Model):
    """
    Groups multiple TableMetadata instances to share the same database table.
    Enables multiple pages to use the same underlying data with different views/behaviors.
    """
    group_name = models.CharField(
        max_length=200,
        verbose_name=_("Group Name"),
        help_text=_("Descriptive name for this shared table group (e.g., 'Kayıt İşlemleri Ortak')")
    )

    shared_db_table_name = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        verbose_name=_("Shared DB Table Name"),
        help_text=_("Physical database table name that all tables in this group share")
    )

    database_alias = models.CharField(
        max_length=50,
        default='default',
        verbose_name=_("Database Alias"),
        help_text=_("Which database this shared table exists in")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description"),
        help_text=_("Optional description of what this shared table group is for")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'shared_table_group'
        verbose_name = _("Shared Table Group")
        verbose_name_plural = _("Shared Table Groups")
        ordering = ['group_name']

    def __str__(self):
        return f"{self.group_name} ({self.shared_db_table_name})"


class ColumnOverride(models.Model):
    """
    Per-table column behavior overrides for shared tables.
    Allows the same column to behave differently in different table contexts.
    """
    table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='column_overrides',
        verbose_name=_("Table"),
        help_text=_("Which table this override applies to")
    )

    column = models.ForeignKey(
        'ColumnMetadata',
        on_delete=models.CASCADE,
        related_name='overrides',
        verbose_name=_("Column"),
        help_text=_("Which column to override")
    )

    # Visibility Overrides
    is_visible_in_table = models.BooleanField(
        null=True,
        blank=True,
        verbose_name=_("Visible in Table Override"),
        help_text=_("Override column visibility in table view (null = use default)")
    )

    is_visible_in_form = models.BooleanField(
        null=True,
        blank=True,
        verbose_name=_("Visible in Form Override"),
        help_text=_("Override column visibility in form view (null = use default)")
    )

    # Editability Overrides
    is_editable = models.BooleanField(
        null=True,
        blank=True,
        verbose_name=_("Editable Override"),
        help_text=_("Override column editability (null = use default)")
    )

    # Dropdown Behavior Overrides
    dropdown_locked = models.BooleanField(
        null=True,
        blank=True,
        verbose_name=_("Dropdown Locked Override"),
        help_text=_("Override dropdown lock state (null = use default)")
    )

    # Status Filter Conditions
    status_filter_conditions = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Status Filter Conditions"),
        help_text=_("Filter records by status in this table. Format: [{'column': 'status', 'operator': '==', 'value': 'Aktif'}]")
    )

    # Display Name Override
    display_name_override = models.CharField(
        max_length=200,
        blank=True,
        null=True,
        verbose_name=_("Display Name Override"),
        help_text=_("Override column display name for this table (null = use default)")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'column_override'
        verbose_name = _("Column Override")
        verbose_name_plural = _("Column Overrides")
        unique_together = ['table', 'column']
        ordering = ['table', 'column']

    def __str__(self):
        return f"{self.table.display_name} → {self.column.column_name} override"


class FieldMetadata(models.Model):
    """
    Reusable input field definitions that can be used across multiple dialogs and pages.
    Manages all input field configurations centrally.
    """
    # Basic Information
    field_name = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        verbose_name=_("Field Name"),
        help_text=_("Unique identifier for this field (e.g., 'customer_name', 'order_date')")
    )

    integration_id = models.CharField(
        max_length=200,
        unique=True,
        blank=True,
        null=True,
        db_index=True,
        verbose_name=_("Integration ID"),
        help_text=_("Unique ID for integration mapping (auto-generated: FLD_{field_name})")
    )

    display_name = models.CharField(
        max_length=200,
        verbose_name=_("Display Name"),
        help_text=_("User-friendly label shown in forms")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description"),
        help_text=_("Optional description of what this field is for")
    )

    # Field Type
    FIELD_TYPE_CHOICES = [
        ('text', 'Text'),
        ('textarea', 'Text Area'),
        ('number', 'Number'),
        ('email', 'Email'),
        ('password', 'Password'),
        ('date', 'Date'),
        ('datetime', 'Date Time'),
        ('select', 'Select Dropdown'),
        ('select_int', 'Select Dropdown (Integer)'),
        ('select_str', 'Select Dropdown (String)'),
        ('multiselect', 'Multi-Select'),
        ('checkbox', 'Checkbox'),
        ('radio', 'Radio Buttons'),
        ('file', 'File Upload'),
        ('color', 'Color Picker'),
    ]

    field_type = models.CharField(
        max_length=50,
        choices=FIELD_TYPE_CHOICES,
        default='text',
        verbose_name=_("Field Type"),
        help_text=_("Type of input field")
    )

    # Relationships
    table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='fields',
        null=True,
        blank=True,
        verbose_name=_("Table"),
        help_text=_("Which table/page this field belongs to")
    )

    target_column = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Target Column"),
        help_text=_("Which table column this field writes data to")
    )

    dialogs = models.ManyToManyField(
        'DialogMetadata',
        related_name='dialog_fields',
        blank=True,
        verbose_name=_("Used in Dialogs"),
        help_text=_("Which dialogs use this field")
    )

    # Validation Rules
    is_required = models.BooleanField(
        default=False,
        verbose_name=_("Required"),
        help_text=_("Is this field mandatory?")
    )

    validation_regex = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("Validation Regex"),
        help_text=_("Regular expression for validation")
    )

    default_value = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("Default Value"),
        help_text=_("Default value for this field")
    )

    min_length = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Min Length"),
        help_text=_("Minimum character length (for text fields)")
    )

    max_length = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Max Length"),
        help_text=_("Maximum character length (for text fields)")
    )

    min_value = models.DecimalField(
        max_digits=20,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("Min Value"),
        help_text=_("Minimum value (for number fields)")
    )

    max_value = models.DecimalField(
        max_digits=20,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("Max Value"),
        help_text=_("Maximum value (for number fields)")
    )

    # UI Configuration
    placeholder = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("Placeholder"),
        help_text=_("Placeholder text shown in empty field")
    )

    help_text = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Help Text"),
        help_text=_("Additional help text shown below field")
    )

    input_width = models.CharField(
        max_length=20,
        choices=[
            ('full', 'Full Width'),
            ('half', 'Half Width'),
            ('third', 'Third Width'),
            ('quarter', 'Quarter Width'),
        ],
        default='full',
        verbose_name=_("Input Width"),
        help_text=_("Width of the input field in forms")
    )

    order = models.IntegerField(
        default=0,
        verbose_name=_("Order"),
        help_text=_("Display order in forms")
    )

    # Options for Select/Radio/Checkbox fields
    options = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Options"),
        help_text=_("Options for select/radio/checkbox fields (JSON array)")
    )

    # PDF File Configuration (for field_type='file')
    pdf_storage_path = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("PDF Storage Path"),
        help_text=_("Folder path where PDF files will be stored (e.g., /home/user/project/pdfs/)")
    )

    pdf_filename_fields = models.JSONField(
        blank=True,
        null=True,
        default=list,
        verbose_name=_("PDF Filename Fields"),
        help_text=_("List of form field names to include in PDF filename (e.g., ['plaka_1', 'tarih'])")
    )

    # Metadata
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("Is this field currently active?")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'field_metadata'
        verbose_name = _("Field Metadata")
        verbose_name_plural = _("Field Metadata")
        ordering = ['order', 'field_name']

    def __str__(self):
        return f"{self.display_name} ({self.field_name})"

    def save(self, *args, **kwargs):
        """Auto-generate integration_id if not provided"""
        if not self.integration_id:
            self.integration_id = f"FLD_{self.field_name}"
        super().save(*args, **kwargs)


# ==================== REPORT MANAGEMENT MODELS ====================

class ReportMetadata(models.Model):
    """
    Defines metadata for user-created reports.
    Stores report configuration including columns, JOINs, filters, and display settings.
    """

    # Basic Information
    name = models.CharField(
        max_length=200,
        verbose_name=_("Report Name"),
        help_text=_("User-friendly name for the report")
    )

    description = models.TextField(
        blank=True,
        null=True,
        verbose_name=_("Description"),
        help_text=_("What this report shows")
    )

    # Data Source Configuration
    base_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='base_reports',
        verbose_name=_("Base Table"),
        help_text=_("Primary table for the report")
    )

    # Column Selection (JSONField with column names and display settings)
    selected_columns = models.JSONField(
        default=list,
        verbose_name=_("Selected Columns"),
        help_text=_("List of columns to include: [{'column': 'name', 'display_name': 'Ad', 'aggregation': 'count'}]")
    )

    # Visualization Parameters (X/Y Axis for charts)
    x_axis_column = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("X Axis Column"),
        help_text=_("Column for X axis (category/date) in charts")
    )

    y_axis_columns = models.JSONField(
        default=list,
        blank=True,
        null=True,
        verbose_name=_("Y Axis Columns"),
        help_text=_("List of columns for Y axis (values) in charts: ['price', 'quantity']")
    )

    # Display Configuration
    display_mode = models.CharField(
        max_length=20,
        choices=[
            ('table', 'Table Only'),
            ('chart', 'Chart Only'),
            ('both', 'Table + Chart'),
        ],
        default='table',
        verbose_name=_("Display Mode"),
        help_text=_("How to display results")
    )

    chart_type = models.CharField(
        max_length=20,
        choices=[
            ('bar', 'Bar Chart'),
            ('line', 'Line Chart'),
            ('pie', 'Pie Chart'),
            ('doughnut', 'Doughnut Chart'),
        ],
        blank=True,
        null=True,
        verbose_name=_("Chart Type"),
        help_text=_("Type of chart to display")
    )

    # Sorting
    order_direction = models.CharField(
        max_length=4,
        choices=[
            ('asc', 'Ascending'),
            ('desc', 'Descending'),
        ],
        default='asc',
        verbose_name=_("Order Direction")
    )

    # Metadata
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_reports',
        verbose_name=_("Created By")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active")
    )

    show_on_dashboard = models.BooleanField(
        default=False,
        verbose_name=_("Show on Dashboard"),
        help_text=_("Display this report on the main dashboard")
    )

    execution_count = models.IntegerField(
        default=0,
        verbose_name=_("Execution Count"),
        help_text=_("Number of times this report has been run")
    )

    last_executed_at = models.DateTimeField(
        blank=True,
        null=True,
        verbose_name=_("Last Executed At")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'report_metadata'
        verbose_name = _("Report")
        verbose_name_plural = _("Reports")
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class ReportJoin(models.Model):
    """
    Defines table JOIN relationships for reports.
    Allows combining data from multiple tables.
    """

    report = models.ForeignKey(
        'ReportMetadata',
        on_delete=models.CASCADE,
        related_name='joins',
        verbose_name=_("Report")
    )

    join_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='report_joins',
        verbose_name=_("Join Table"),
        help_text=_("Table to join with")
    )

    join_type = models.CharField(
        max_length=20,
        choices=[
            ('inner', 'INNER JOIN'),
            ('left', 'LEFT JOIN'),
            ('right', 'RIGHT JOIN'),
        ],
        default='left',
        verbose_name=_("Join Type")
    )

    # Join condition: base_table.column = join_table.column
    base_column = models.CharField(
        max_length=100,
        verbose_name=_("Base Table Column"),
        help_text=_("Column from base table for JOIN condition")
    )

    join_column = models.CharField(
        max_length=100,
        verbose_name=_("Join Table Column"),
        help_text=_("Column from join table for JOIN condition")
    )

    order = models.IntegerField(
        default=0,
        verbose_name=_("Order"),
        help_text=_("Order of JOIN operations")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'report_join'
        verbose_name = _("Report Join")
        verbose_name_plural = _("Report Joins")
        ordering = ['report', 'order']

    def __str__(self):
        return f"{self.report.name} - {self.join_type} {self.join_table.display_name}"


class ReportParameter(models.Model):
    """
    Defines dynamic parameters/filters for reports.
    Users can set values when running the report.
    """

    report = models.ForeignKey(
        'ReportMetadata',
        on_delete=models.CASCADE,
        related_name='parameters',
        verbose_name=_("Report")
    )

    parameter_name = models.CharField(
        max_length=100,
        verbose_name=_("Parameter Name"),
        help_text=_("Internal name for this parameter")
    )

    display_name = models.CharField(
        max_length=200,
        verbose_name=_("Display Name"),
        help_text=_("Label shown to user")
    )

    parameter_type = models.CharField(
        max_length=20,
        choices=[
            ('date', 'Date'),
            ('date_range', 'Date Range'),
            ('text', 'Text Input'),
            ('number', 'Number'),
            ('dropdown', 'Dropdown'),
        ],
        verbose_name=_("Parameter Type")
    )

    # Column to filter
    target_column = models.CharField(
        max_length=100,
        verbose_name=_("Target Column"),
        help_text=_("Which column this parameter filters")
    )

    # Filter operator
    operator = models.CharField(
        max_length=20,
        choices=[
            ('eq', 'Equals (=)'),
            ('ne', 'Not Equals (!=)'),
            ('gt', 'Greater Than (>)'),
            ('gte', 'Greater Than or Equal (>=)'),
            ('lt', 'Less Than (<)'),
            ('lte', 'Less Than or Equal (<=)'),
            ('like', 'Contains (LIKE)'),
            ('in', 'In List (IN)'),
            ('between', 'Between (for date ranges)'),
        ],
        default='eq',
        verbose_name=_("Operator")
    )

    # Default value
    default_value = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("Default Value")
    )

    # Dropdown options (for parameter_type='dropdown')
    dropdown_options = models.JSONField(
        blank=True,
        null=True,
        verbose_name=_("Dropdown Options"),
        help_text=_("Options for dropdown: [{'value': '1', 'label': 'Active'}]")
    )

    is_required = models.BooleanField(
        default=False,
        verbose_name=_("Required")
    )

    order = models.IntegerField(
        default=0,
        verbose_name=_("Order")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'report_parameter'
        verbose_name = _("Report Parameter")
        verbose_name_plural = _("Report Parameters")
        ordering = ['report', 'order']

    def __str__(self):
        return f"{self.report.name} - {self.display_name}"


class SMTPSettings(models.Model):
    """
    SMTP Email Configuration Settings
    Singleton model - only one instance should exist
    """
    smtp_host = models.CharField(
        max_length=255,
        verbose_name=_("SMTP Host"),
        help_text=_("SMTP server hostname (e.g., smtp.gmail.com)")
    )

    smtp_port = models.IntegerField(
        default=587,
        verbose_name=_("SMTP Port"),
        help_text=_("SMTP server port (usually 587 for TLS, 465 for SSL, 25 for plain)")
    )

    smtp_username = models.CharField(
        max_length=255,
        verbose_name=_("SMTP Username"),
        help_text=_("Email address or username for authentication")
    )

    smtp_password = models.CharField(
        max_length=255,
        verbose_name=_("SMTP Password"),
        help_text=_("Password for SMTP authentication")
    )

    use_tls = models.BooleanField(
        default=True,
        verbose_name=_("Use TLS"),
        help_text=_("Use TLS encryption (recommended for port 587)")
    )

    use_ssl = models.BooleanField(
        default=False,
        verbose_name=_("Use SSL"),
        help_text=_("Use SSL encryption (recommended for port 465)")
    )

    from_email = models.EmailField(
        verbose_name=_("From Email"),
        help_text=_("Default 'From' email address for outgoing emails")
    )

    from_name = models.CharField(
        max_length=255,
        blank=True,
        verbose_name=_("From Name"),
        help_text=_("Display name for outgoing emails")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("Enable/disable SMTP email sending")
    )

    password_reset_template = models.TextField(
        blank=True,
        default='''Merhaba {user_full_name},

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{reset_url}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
Software Structure Ekibi''',
        verbose_name=_("Password Reset Email Template"),
        help_text=_("Email template for password reset. Available variables: {user_full_name}, {reset_url}")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'smtp_settings'
        verbose_name = _("SMTP Settings")
        verbose_name_plural = _("SMTP Settings")

    def __str__(self):
        return f"SMTP: {self.smtp_host}:{self.smtp_port}"

    def save(self, *args, **kwargs):
        """Ensure only one instance exists (singleton pattern) and clean data"""
        self.pk = 1

        # Clean string fields to remove non-ASCII characters and whitespace
        if self.smtp_host:
            self.smtp_host = self.smtp_host.strip().encode('ascii', 'ignore').decode('ascii')
        if self.smtp_username:
            self.smtp_username = self.smtp_username.strip().encode('ascii', 'ignore').decode('ascii')
        if self.smtp_password:
            self.smtp_password = self.smtp_password.strip().encode('ascii', 'ignore').decode('ascii')
        if self.from_email:
            self.from_email = self.from_email.strip()
        if self.from_name:
            self.from_name = self.from_name.strip()

        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        """Load the singleton instance"""
        obj, created = cls.objects.get_or_create(pk=1)
        return obj


class EmailTemplate(models.Model):
    """
    Email Template Configuration
    Stores email templates with scheduling options
    """
    SCHEDULE_TYPE_CHOICES = [
        ('one_time', _('One Time')),
        ('recurring', _('Recurring')),
    ]

    INTERVAL_CHOICES = [
        ('hourly', _('Every Hour')),
        ('daily', _('Daily')),
        ('weekly', _('Weekly')),
        ('monthly', _('Monthly')),
    ]

    name = models.CharField(
        max_length=255,
        verbose_name=_("Template Name"),
        help_text=_("Name for this email template")
    )

    recipients = models.JSONField(
        default=list,
        verbose_name=_("Recipients"),
        help_text=_("List of email addresses to send to")
    )

    cc_recipients = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("CC Recipients"),
        help_text=_("List of email addresses to CC")
    )

    subject = models.CharField(
        max_length=500,
        verbose_name=_("Subject"),
        help_text=_("Email subject line")
    )

    body = models.TextField(
        verbose_name=_("Body"),
        help_text=_("Email body content (HTML supported)")
    )

    attachments = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Attachments"),
        help_text=_("List of file paths to attach")
    )

    schedule_type = models.CharField(
        max_length=20,
        choices=SCHEDULE_TYPE_CHOICES,
        default='one_time',
        verbose_name=_("Schedule Type")
    )

    schedule_interval = models.CharField(
        max_length=20,
        choices=INTERVAL_CHOICES,
        blank=True,
        null=True,
        verbose_name=_("Schedule Interval"),
        help_text=_("For recurring emails")
    )

    schedule_time = models.TimeField(
        blank=True,
        null=True,
        verbose_name=_("Schedule Time"),
        help_text=_("Time of day to send (for daily/weekly/monthly)")
    )

    next_send_date = models.DateTimeField(
        blank=True,
        null=True,
        verbose_name=_("Next Send Date"),
        help_text=_("When to send the next email")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("Enable/disable this email template")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'email_templates'
        verbose_name = _("Email Template")
        verbose_name_plural = _("Email Templates")
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class EmailLog(models.Model):
    """
    Email Send Log
    Records all sent emails with status
    """
    STATUS_CHOICES = [
        ('success', _('Success')),
        ('failed', _('Failed')),
        ('pending', _('Pending')),
    ]

    template = models.ForeignKey(
        EmailTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='logs',
        verbose_name=_("Template")
    )

    recipients = models.JSONField(
        default=list,
        verbose_name=_("Recipients")
    )

    cc_recipients = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("CC Recipients")
    )

    subject = models.CharField(
        max_length=500,
        verbose_name=_("Subject")
    )

    body = models.TextField(
        verbose_name=_("Body")
    )

    attachments = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Attachments")
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        verbose_name=_("Status")
    )

    error_message = models.TextField(
        blank=True,
        null=True,
        verbose_name=_("Error Message"),
        help_text=_("Error details if send failed")
    )

    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_logs'
        verbose_name = _("Email Log")
        verbose_name_plural = _("Email Logs")
        ordering = ['-sent_at']

    def __str__(self):
        return f"{self.subject} - {self.status} ({self.sent_at})"


class IntegrationConfig(models.Model):
    """
    Integration Configuration
    Defines webhook integrations that receive JSON data from external sources
    and write to database tables using complex matching rules
    """
    name = models.CharField(
        max_length=255,
        verbose_name=_("Integration Name"),
        help_text=_("Descriptive name for this integration")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description"),
        help_text=_("What this integration does")
    )

    webhook_token = models.CharField(
        max_length=255,
        unique=True,
        verbose_name=_("Webhook Token"),
        help_text=_("Unique token for authenticating webhook calls")
    )

    custom_base_url = models.CharField(
        max_length=500,
        blank=True,
        null=True,
        verbose_name=_("Custom Base URL"),
        help_text=_("Custom base URL for webhook (e.g., https://your-domain.ngrok-free.dev). Leave empty for localhost.")
    )

    target_table = models.CharField(
        max_length=255,
        verbose_name=_("Target Table"),
        help_text=_("Database table name to write data (e.g., 'shipments')")
    )

    target_model = models.CharField(
        max_length=255,
        verbose_name=_("Target Model"),
        help_text=_("Django model name (e.g., 'Shipment')")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("Enable/disable this integration")
    )

    # Field mapping: {json_field: db_field}
    field_mapping = models.JSONField(
        default=dict,
        verbose_name=_("Field Mapping"),
        help_text=_("Map JSON fields to database fields: {\"json_field\": \"db_field\"}")
    )

    # Field transformations: {field: [transformations]}
    field_transformations = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("Field Transformations"),
        help_text=_("Auto transformations: {\"field\": [\"trim\", \"lowercase\", \"remove_spaces\"]}")
    )

    # Matching rules configuration
    matching_strategy = models.CharField(
        max_length=20,
        choices=[
            ('best_match', _('Best Match (highest score)')),
            ('first_match', _('First Match')),
            ('all_matches', _('All Matches')),
        ],
        default='best_match',
        verbose_name=_("Matching Strategy"),
        help_text=_("What to do when multiple records match")
    )

    on_no_match = models.CharField(
        max_length=20,
        choices=[
            ('log_error', _('Log Error')),
            ('create_new', _('Create New Record')),
            ('ignore', _('Ignore')),
        ],
        default='log_error',
        verbose_name=_("On No Match"),
        help_text=_("Action when no matching record found")
    )

    on_multiple_matches = models.CharField(
        max_length=20,
        choices=[
            ('update_best', _('Update Best Match')),
            ('update_all', _('Update All')),
            ('log_error', _('Log Error')),
            ('create_new', _('Create New Record')),
        ],
        default='update_best',
        verbose_name=_("On Multiple Matches"),
        help_text=_("Action when multiple records match")
    )

    time_tolerance_minutes = models.IntegerField(
        default=240,
        verbose_name=_("Time Tolerance (minutes)"),
        help_text=_("Time difference tolerance for time-based matching (default: 240 = 4 hours)")
    )

    # Statistics
    total_calls = models.IntegerField(default=0, verbose_name=_("Total Calls"))
    successful_calls = models.IntegerField(default=0, verbose_name=_("Successful Calls"))
    failed_calls = models.IntegerField(default=0, verbose_name=_("Failed Calls"))
    last_call_at = models.DateTimeField(null=True, blank=True, verbose_name=_("Last Call"))

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'integration_configs'
        verbose_name = _("Integration Configuration")
        verbose_name_plural = _("Integration Configurations")
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    def generate_webhook_url(self, request=None):
        """Generate the full webhook URL"""
        webhook_path = f'/api/metadata/integrations/webhook/{self.webhook_token}/'
        
        # Use custom base URL if set
        if self.custom_base_url:
            base_url = self.custom_base_url.rstrip('/')
            return f'{base_url}{webhook_path}'
        
        # Otherwise use request or localhost
        if request:
            return request.build_absolute_uri(webhook_path)
        return f'http://localhost:8000{webhook_path}'


class IntegrationRule(models.Model):
    """
    Integration Matching and Update Rules
    Defines conditions for finding matching records and what fields to update
    """
    OPERATOR_CHOICES = [
        ('equals', _('Equals (=)')),
        ('not_equals', _('Not Equals (!=)')),
        ('greater_than', _('Greater Than (>)')),
        ('less_than', _('Less Than (<)')),
        ('greater_equal', _('Greater or Equal (>=)')),
        ('less_equal', _('Less or Equal (<=)')),
        ('between', _('Between')),
        ('contains', _('Contains')),
        ('starts_with', _('Starts With')),
        ('ends_with', _('Ends With')),
        ('regex', _('Regex Match')),
        ('is_null', _('Is NULL')),
        ('is_not_null', _('Is Not NULL')),
        ('time_diff', _('Time Difference')),
    ]

    integration = models.ForeignKey(
        IntegrationConfig,
        on_delete=models.CASCADE,
        related_name='rules',
        verbose_name=_("Integration")
    )

    rule_type = models.CharField(
        max_length=20,
        choices=[
            ('matching', _('Matching Rule')),
            ('update', _('Update Rule')),
        ],
        verbose_name=_("Rule Type"),
        help_text=_("Matching rules find records, Update rules define what to update")
    )

    # For grouping rules with AND/OR logic
    group_id = models.IntegerField(
        default=0,
        verbose_name=_("Group ID"),
        help_text=_("Rules with same group_id are grouped together")
    )

    group_operator = models.CharField(
        max_length=5,
        choices=[
            ('AND', 'AND'),
            ('OR', 'OR'),
        ],
        default='AND',
        verbose_name=_("Group Operator"),
        help_text=_("How to combine with other rules in same group")
    )

    # Matching condition
    source_field = models.CharField(
        max_length=255,
        verbose_name=_("Source Field"),
        help_text=_("Field from incoming JSON data")
    )

    target_field = models.CharField(
        max_length=255,
        verbose_name=_("Target Field"),
        help_text=_("Database field to compare/update")
    )

    operator = models.CharField(
        max_length=20,
        choices=OPERATOR_CHOICES,
        verbose_name=_("Operator"),
        help_text=_("Comparison operator")
    )

    # For operators that need extra values (BETWEEN, time_diff)
    compare_value = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Compare Value"),
        help_text=_("Value to compare against (for some operators)")
    )

    # Rule weight for scoring (higher = more important)
    weight = models.IntegerField(
        default=1,
        verbose_name=_("Weight"),
        help_text=_("Importance of this rule for match scoring (1-10)")
    )

    # Whether this rule is required for a match
    is_required = models.BooleanField(
        default=False,
        verbose_name=_("Required"),
        help_text=_("If true, record MUST match this rule")
    )

    # Field transformations before comparison
    apply_transformations = models.BooleanField(
        default=True,
        verbose_name=_("Apply Transformations"),
        help_text=_("Apply field transformations before matching")
    )

    order = models.IntegerField(
        default=0,
        verbose_name=_("Order"),
        help_text=_("Execution order")
    )

    class Meta:
        db_table = 'integration_rules'
        verbose_name = _("Integration Rule")
        verbose_name_plural = _("Integration Rules")
        ordering = ['integration', 'order', 'group_id']

    def __str__(self):
        return f"{self.integration.name} - {self.source_field} {self.operator} {self.target_field}"


class IntegrationLog(models.Model):
    """
    Integration Webhook Call Log
    Records all webhook calls and processing results
    """
    STATUS_CHOICES = [
        ('success', _('Success')),
        ('partial', _('Partial Success')),
        ('failed', _('Failed')),
        ('no_match', _('No Match Found')),
        ('multiple_matches', _('Multiple Matches')),
    ]

    integration = models.ForeignKey(
        IntegrationConfig,
        on_delete=models.CASCADE,
        related_name='logs',
        verbose_name=_("Integration")
    )

    # Incoming data
    payload = models.JSONField(
        verbose_name=_("Payload"),
        help_text=_("Incoming JSON data")
    )

    # Processing results
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        verbose_name=_("Status")
    )

    matched_records = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Matched Records"),
        help_text=_("List of matched record IDs with scores")
    )

    updated_records = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Updated Records"),
        help_text=_("List of updated record IDs")
    )

    match_score = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Match Score"),
        help_text=_("Best match score (0-100)")
    )

    error_message = models.TextField(
        blank=True,
        verbose_name=_("Error Message"),
        help_text=_("Error details if processing failed")
    )

    processing_time_ms = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Processing Time (ms)"),
        help_text=_("Time taken to process this webhook call")
    )

    # Request metadata
    source_ip = models.GenericIPAddressField(
        null=True,
        blank=True,
        verbose_name=_("Source IP")
    )

    user_agent = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("User Agent")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'integration_logs'
        verbose_name = _("Integration Log")
        verbose_name_plural = _("Integration Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['integration', '-created_at']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.integration.name} - {self.status} ({self.created_at})"


class IntegrationQueue(models.Model):
    """
    Integration Queue - Tracks pending/failed integration records
    Records that couldn't be matched or failed during processing are stored here
    for manual review or retry
    """
    STATUS_CHOICES = [
        ('pending', _('Pending - Awaiting Processing')),
        ('no_match', _('No Match - No matching record found')),
        ('multiple_matches', _('Multiple Matches - Manual review needed')),
        ('failed', _('Failed - Processing error')),
        ('retrying', _('Retrying - Attempting again')),
        ('resolved', _('Resolved - Manually processed')),
        ('expired', _('Expired - Too old to process')),
    ]

    integration = models.ForeignKey(
        IntegrationConfig,
        on_delete=models.CASCADE,
        related_name='queue_items',
        verbose_name=_("Integration")
    )

    # Original payload data
    payload = models.JSONField(
        verbose_name=_("Payload"),
        help_text=_("Original incoming JSON data")
    )

    # Transformed payload (after field mapping)
    transformed_payload = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Transformed Payload"),
        help_text=_("Payload after field mapping transformations")
    )

    # Status and reason
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        verbose_name=_("Status")
    )

    failure_reason = models.TextField(
        blank=True,
        verbose_name=_("Failure Reason"),
        help_text=_("Detailed explanation of why this record is in queue")
    )

    # Matching details
    matched_records = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Matched Records"),
        help_text=_("Records that partially matched (if any)")
    )

    best_match_score = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Best Match Score"),
        help_text=_("Highest match score achieved (0-100)")
    )

    unmatched_rules = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Unmatched Rules"),
        help_text=_("List of rules that failed to match")
    )

    # Target information
    target_table = models.CharField(
        max_length=255,
        verbose_name=_("Target Table"),
        help_text=_("Table where data should be written")
    )

    # Retry tracking
    retry_count = models.IntegerField(
        default=0,
        verbose_name=_("Retry Count"),
        help_text=_("Number of times this record has been retried")
    )

    max_retries = models.IntegerField(
        default=3,
        verbose_name=_("Max Retries"),
        help_text=_("Maximum retry attempts before marking as failed")
    )

    next_retry_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Next Retry At"),
        help_text=_("When to attempt next retry")
    )

    # Resolution
    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Resolved At")
    )

    resolved_by = models.CharField(
        max_length=255,
        blank=True,
        verbose_name=_("Resolved By"),
        help_text=_("User who resolved this queue item")
    )

    resolution_notes = models.TextField(
        blank=True,
        verbose_name=_("Resolution Notes"),
        help_text=_("Notes about how this was resolved")
    )

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'integration_queue'
        verbose_name = _("Integration Queue Item")
        verbose_name_plural = _("Integration Queue")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['integration', 'status']),
            models.Index(fields=['next_retry_at']),
        ]

    def __str__(self):
        return f"{self.integration.name} - {self.status} ({self.created_at})"


# ============================================================================
# TABLE-TO-TABLE MATCHING SYSTEM
# Automatic record matching between source and target tables
# ============================================================================

class TableMatchingConfig(models.Model):
    """
    Table-to-Table Matching Configuration
    Defines how source table records should be matched with target table records

    Example:
    - Source Tables: [shipments, orders] (multiple)
    - Target Table: records (single)
    - When a record is created in 'records', system tries to match it with 'shipments' and 'orders'
    - If matched, writes shipments_id and orders_id to the record
    """

    name = models.CharField(
        max_length=255,
        verbose_name=_("Configuration Name"),
        help_text=_("Descriptive name for this matching configuration")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description"),
        help_text=_("What this matching configuration does")
    )

    # Target table (single)
    target_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='target_matching_configs',
        verbose_name=_("Target Table"),
        help_text=_("Table where matched IDs will be written (e.g., 'records')")
    )

    # Source tables (multiple)
    source_tables = models.ManyToManyField(
        TableMetadata,
        related_name='source_matching_configs',
        verbose_name=_("Source Tables"),
        help_text=_("Tables to match against (e.g., 'shipments', 'orders')")
    )

    # Matching settings
    min_score_threshold = models.IntegerField(
        default=70,
        verbose_name=_("Minimum Score Threshold"),
        help_text=_("Minimum match score (0-100) required for automatic matching")
    )

    auto_match_enabled = models.BooleanField(
        default=True,
        verbose_name=_("Auto-Match Enabled"),
        help_text=_("Automatically match records when new data arrives")
    )

    # Triggering settings
    trigger_on_new_record = models.BooleanField(
        default=True,
        verbose_name=_("Trigger on New Record"),
        help_text=_("Trigger matching when new record is created in target table")
    )

    trigger_on_update = models.BooleanField(
        default=False,
        verbose_name=_("Trigger on Update"),
        help_text=_("Trigger matching when record is updated in target table")
    )

    trigger_on_page_refresh = models.BooleanField(
        default=True,
        verbose_name=_("Trigger on Page Refresh"),
        help_text=_("Trigger matching when user refreshes the page")
    )

    # Periodic matching
    periodic_matching_enabled = models.BooleanField(
        default=True,
        verbose_name=_("Periodic Matching Enabled"),
        help_text=_("Enable periodic background matching for pending records")
    )

    periodic_interval_minutes = models.IntegerField(
        default=5,
        verbose_name=_("Periodic Interval (Minutes)"),
        help_text=_("How often to run periodic matching (in minutes)")
    )

    # What to do on multiple matches
    on_multiple_matches = models.CharField(
        max_length=20,
        choices=[
            ('best_match', _('Use Best Match (highest score)')),
            ('manual', _('Mark for Manual Review')),
            ('skip', _('Skip - Leave Unmatched')),
        ],
        default='best_match',
        verbose_name=_("On Multiple Matches"),
        help_text=_("Action when multiple records match above threshold")
    )

    # What to do on no match
    on_no_match = models.CharField(
        max_length=20,
        choices=[
            ('queue', _('Add to Queue (retry later)')),
            ('skip', _('Skip - Mark as No Match')),
            ('manual', _('Mark for Manual Review')),
        ],
        default='queue',
        verbose_name=_("On No Match"),
        help_text=_("Action when no matching record found")
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("Enable/disable this matching configuration")
    )

    # Statistics
    total_attempts = models.IntegerField(
        default=0,
        verbose_name=_("Total Match Attempts")
    )

    successful_matches = models.IntegerField(
        default=0,
        verbose_name=_("Successful Matches")
    )

    failed_matches = models.IntegerField(
        default=0,
        verbose_name=_("Failed Matches")
    )

    queued_records = models.IntegerField(
        default=0,
        verbose_name=_("Records in Queue")
    )

    last_execution = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Last Execution")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'table_matching_configs'
        verbose_name = _("Table Matching Configuration")
        verbose_name_plural = _("Table Matching Configurations")
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class TableMatchingRule(models.Model):
    """
    Table Matching Rule
    Defines conditions for matching records between source and target tables

    Example:
    - Source Table: shipments
    - Source Field: tracking_number
    - Target Field: barcode
    - Operator: equals
    - Weight: 10 (very important)
    """

    OPERATOR_CHOICES = [
        ('equals', _('Equals (=)')),
        ('not_equals', _('Not Equals (!=)')),
        ('greater_than', _('Greater Than (>)')),
        ('less_than', _('Less Than (<)')),
        ('greater_equal', _('Greater or Equal (>=)')),
        ('less_equal', _('Less or Equal (<=)')),
        ('between', _('Between (min,max)')),
        ('contains', _('Contains (substring)')),
        ('starts_with', _('Starts With')),
        ('ends_with', _('Ends With')),
        ('regex', _('Regex Match')),
        ('is_null', _('Is NULL')),
        ('is_not_null', _('Is Not NULL')),
        ('time_diff', _('Time Difference (within tolerance)')),
    ]

    config = models.ForeignKey(
        TableMatchingConfig,
        on_delete=models.CASCADE,
        related_name='rules',
        verbose_name=_("Matching Configuration")
    )

    # Which source table this rule applies to
    source_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='matching_rules',
        verbose_name=_("Source Table"),
        help_text=_("Which source table this rule applies to")
    )

    # Field mapping
    source_field = models.CharField(
        max_length=255,
        verbose_name=_("Source Field"),
        help_text=_("Field from source table")
    )

    target_field = models.CharField(
        max_length=255,
        verbose_name=_("Target Field"),
        help_text=_("Field from target table to compare")
    )

    # Operator
    operator = models.CharField(
        max_length=20,
        choices=OPERATOR_CHOICES,
        verbose_name=_("Operator"),
        help_text=_("Comparison operator")
    )

    # Optional compare value (for operators like 'between')
    compare_value = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Compare Value"),
        help_text=_("Value to compare against (for some operators like 'between')")
    )

    # Rule importance
    weight = models.IntegerField(
        default=1,
        verbose_name=_("Weight"),
        help_text=_("Importance of this rule for match scoring (1-10)")
    )

    # Is this rule mandatory?
    is_required = models.BooleanField(
        default=False,
        verbose_name=_("Required"),
        help_text=_("If true, record MUST match this rule")
    )

    # Rule grouping
    group_id = models.IntegerField(
        default=0,
        verbose_name=_("Group ID"),
        help_text=_("Rules with same group_id are grouped together")
    )

    group_operator = models.CharField(
        max_length=5,
        choices=[
            ('AND', _('AND - All rules must match')),
            ('OR', _('OR - Any rule must match')),
        ],
        default='AND',
        verbose_name=_("Group Operator"),
        help_text=_("How to combine with other rules in same group")
    )

    # Field transformations
    apply_transformations = models.BooleanField(
        default=True,
        verbose_name=_("Apply Transformations"),
        help_text=_("Apply field transformations before matching (trim, lowercase, etc.)")
    )

    transformations = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Transformations"),
        help_text=_("List of transformations to apply: ['trim', 'lowercase', 'remove_spaces']")
    )

    # Execution order
    order = models.IntegerField(
        default=0,
        verbose_name=_("Order"),
        help_text=_("Execution order (lower numbers execute first)")
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'table_matching_rules'
        verbose_name = _("Table Matching Rule")
        verbose_name_plural = _("Table Matching Rules")
        ordering = ['config', 'source_table', 'order', 'group_id']

    def __str__(self):
        return f"{self.config.name} - {self.source_table.table_name}.{self.source_field} {self.operator} {self.target_field}"


class TableMatchingLog(models.Model):
    """
    Table Matching Log
    Records all matching attempts and results
    Used for debugging and analytics
    """

    STATUS_CHOICES = [
        ('matched', _('Matched Successfully')),
        ('no_match', _('No Match Found')),
        ('multiple_matches', _('Multiple Matches Found')),
        ('below_threshold', _('Below Score Threshold')),
        ('queued', _('Added to Queue')),
        ('manual_review', _('Marked for Manual Review')),
        ('failed', _('Processing Failed')),
    ]

    config = models.ForeignKey(
        TableMatchingConfig,
        on_delete=models.CASCADE,
        related_name='logs',
        verbose_name=_("Matching Configuration")
    )

    # Which source table was used for this match
    source_table = models.ForeignKey(
        TableMetadata,
        on_delete=models.CASCADE,
        related_name='matching_logs',
        verbose_name=_("Source Table")
    )

    # Record IDs
    target_record_id = models.IntegerField(
        verbose_name=_("Target Record ID"),
        help_text=_("ID of the record in target table")
    )

    source_record_id = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Source Record ID"),
        help_text=_("ID of the matched record in source table (null if no match)")
    )

    # Matching results
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        verbose_name=_("Status")
    )

    match_score = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Match Score"),
        help_text=_("Best match score (0-100)")
    )

    # All candidates (if multiple matches)
    all_candidates = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("All Candidates"),
        help_text=_("List of all candidate matches with scores: [{'id': 123, 'score': 85}, ...]")
    )

    # Rule evaluation details
    rule_evaluations = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("Rule Evaluations"),
        help_text=_("Details of which rules matched/failed")
    )

    # Error info
    error_message = models.TextField(
        blank=True,
        verbose_name=_("Error Message"),
        help_text=_("Error details if processing failed")
    )

    # Performance
    processing_time_ms = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Processing Time (ms)")
    )

    # Metadata
    triggered_by = models.CharField(
        max_length=50,
        blank=True,
        verbose_name=_("Triggered By"),
        help_text=_("What triggered this match: 'new_record', 'periodic', 'manual', 'page_refresh'")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'table_matching_logs'
        verbose_name = _("Table Matching Log")
        verbose_name_plural = _("Table Matching Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['config', '-created_at']),
            models.Index(fields=['status']),
            models.Index(fields=['target_record_id']),
            models.Index(fields=['source_record_id']),
        ]

    def __str__(self):
        return f"{self.config.name} - {self.status} (Target: {self.target_record_id}, Source: {self.source_record_id})"


class PopupMetadata(models.Model):
    """
    Popup notification configuration for the application.
    Supports dynamic content with variables, role-based visibility, and notification history.
    """

    VISIBILITY_CHOICES = [
        ('all', 'Herkese Göster'),
        ('roles', 'Belirli Roller'),
        ('page_access', 'Sayfa Erişimine Göre'),
    ]

    # Basic Information
    popup_name = models.CharField(
        max_length=100,
        unique=True,
        verbose_name=_("Popup Adı"),
        help_text=_("Unique identifier for this popup")
    )

    display_title = models.CharField(
        max_length=200,
        verbose_name=_("Başlık"),
        help_text=_("Title shown in the popup header")
    )

    # Content - supports variables like {plaka}, {depo}
    content_template = models.TextField(
        verbose_name=_("İçerik Şablonu"),
        help_text=_("Popup content with variables: {plaka} nolu araç {depo} deposunda")
    )

    # Trigger Configuration - New unified trigger field
    trigger = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Tetikleyici"),
        help_text=_("Popup tetikleyici seçimi")
    )

    trigger_delay_seconds = models.IntegerField(
        default=0,
        verbose_name=_("Gecikme (saniye)"),
        help_text=_("Delay before showing popup (for time_delay trigger)")
    )

    # Button trigger - which button triggers this popup
    trigger_button = models.ForeignKey(
        'ButtonMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='triggered_popups',
        verbose_name=_("Tetikleyici Buton"),
        help_text=_("Button that triggers this popup (for button_click trigger)")
    )

    # Visibility Configuration
    visibility_type = models.CharField(
        max_length=20,
        choices=VISIBILITY_CHOICES,
        default='all',
        verbose_name=_("Görünürlük Tipi")
    )

    # For role-based visibility
    allowed_roles = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("İzinli Roller"),
        help_text=_("List of role names: ['admin', 'superadmin']")
    )

    # For page-access based visibility
    required_page = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='access_required_popups',
        verbose_name=_("Gerekli Sayfa Erişimi"),
        help_text=_("User must have access to this page to see the popup")
    )

    # Auto-close Configuration
    auto_close_seconds = models.IntegerField(
        default=0,
        verbose_name=_("Otomatik Kapanma (saniye)"),
        help_text=_("0 = no auto-close, otherwise closes after X seconds")
    )

    # Display Configuration
    show_close_button = models.BooleanField(
        default=True,
        verbose_name=_("Kapatma Butonu Göster")
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Aktif")
    )

    # Priority for ordering
    priority = models.IntegerField(
        default=0,
        verbose_name=_("Öncelik"),
        help_text=_("Higher priority popups show first")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'popup_metadata'
        verbose_name = _("Popup")
        verbose_name_plural = _("Popups")
        ordering = ['-priority', '-created_at']

    def __str__(self):
        return f"{self.display_title} ({self.popup_name})"

    def get_variables_from_template(self):
        """Extract variable names from content_template"""
        import re
        return re.findall(r'\{(\w+)\}', self.content_template)


class PopupHistory(models.Model):
    """
    Tracks which popups have been shown to which users.
    Used for the notification bell history.
    """

    STATUS_CHOICES = [
        ('shown', 'Gösterildi'),
        ('closed', 'Kapatıldı'),
        ('auto_closed', 'Otomatik Kapandı'),
        ('expired', 'Süresi Doldu'),
    ]

    popup = models.ForeignKey(
        PopupMetadata,
        on_delete=models.CASCADE,
        related_name='history',
        verbose_name=_("Popup")
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='popup_history',
        verbose_name=_("Kullanıcı"),
        null=True,
        blank=True
    )

    # Rendered content with actual values
    rendered_content = models.TextField(
        verbose_name=_("Gösterilen İçerik"),
        help_text=_("Content with variables replaced by actual values")
    )

    # Variable values used
    variable_values = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("Değişken Değerleri"),
        help_text=_("{'plaka': '34 ABC 123', 'depo': 'Merkez'}")
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='shown',
        verbose_name=_("Durum")
    )

    is_read = models.BooleanField(
        default=False,
        verbose_name=_("Okundu")
    )

    shown_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'popup_history'
        verbose_name = _("Popup Geçmişi")
        verbose_name_plural = _("Popup Geçmişleri")
        ordering = ['-shown_at']
        indexes = [
            models.Index(fields=['user', '-shown_at']),
            models.Index(fields=['user', 'is_read']),
        ]

    def __str__(self):
        return f"{self.popup.display_title} - {self.user.username} ({self.status})"


# ==================== TRIGGER SYSTEM MODELS ====================

class TriggerConfig(models.Model):
    """
    Tetikleme konfigürasyonu
    Integration webhook'larından gelen verileri kontrol edip aksiyon alır
    """

    TRIGGER_SOURCE_CHOICES = [
        ('webhook', 'Webhook'),
        ('interval', 'Interval (Periyodik)'),
        ('both', 'Hem Webhook Hem Interval'),
        ('table_change', 'Tablo Değişikliği'),
        ('manual', 'Manuel Tetikleme'),
        ('page_load', 'Sayfa Yüklenme'),
    ]

    TRIGGER_LOGIC_CHOICES = [
        ('if_conditions_met', 'Koşullar Sağlanırsa Tetikle'),
        ('if_conditions_fail', 'Koşullar Sağlanmazsa Tetikle'),
    ]

    # Temel Bilgiler
    trigger_name = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        verbose_name=_("Tetikleme Adı"),
        help_text=_("Benzersiz tanımlayıcı")
    )

    display_name = models.CharField(
        max_length=200,
        verbose_name=_("Görünen Ad"),
        help_text=_("Kullanıcıya gösterilecek isim")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Açıklama")
    )

    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Aktif")
    )

    # Kaynak Konfigürasyonu
    trigger_source = models.CharField(
        max_length=30,
        choices=TRIGGER_SOURCE_CHOICES,
        default='webhook',
        verbose_name=_("Tetikleme Kaynağı")
    )

    # Interval (Periyodik) Konfigürasyonu
    interval_minutes = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Interval (Dakika)"),
        help_text=_("Kaç dakikada bir çalışacak? (interval veya both seçildiğinde)")
    )

    # Integration seçimi
    integration = models.ForeignKey(
        'IntegrationConfig',
        on_delete=models.CASCADE,
        related_name='triggers',
        null=True,
        blank=True,
        verbose_name=_("Entegrasyon"),
        help_text=_("Hangi entegrasyonu dinleyecek")
    )

    # Tetikleme Mantığı
    trigger_logic = models.CharField(
        max_length=30,
        choices=TRIGGER_LOGIC_CHOICES,
        default='if_conditions_fail',
        verbose_name=_("Tetikleme Mantığı"),
        help_text=_("Koşullar sağlandığında mı yoksa sağlanmadığında mı tetiklensin")
    )

    # Performans ve Rate Limiting
    priority = models.IntegerField(
        default=0,
        verbose_name=_("Öncelik"),
        help_text=_("Yüksek öncelikli tetiklemeler önce çalışır")
    )

    max_triggers_per_minute = models.IntegerField(
        default=60,
        verbose_name=_("Dakikada Max Tetikleme"),
        help_text=_("Rate limiting için maksimum tetikleme sayısı")
    )

    # İstatistikler
    trigger_count = models.IntegerField(
        default=0,
        verbose_name=_("Toplam Tetikleme Sayısı")
    )

    last_triggered_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Son Tetikleme")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'trigger_config'
        verbose_name = _("Tetikleme")
        verbose_name_plural = _("Tetiklemeler")
        ordering = ['-priority', '-created_at']
        indexes = [
            models.Index(fields=['integration', 'is_active', '-priority']),
            models.Index(fields=['-created_at']),
        ]

    def __str__(self):
        return f"{self.display_name} ({self.trigger_name})"


class TriggerConditionGroup(models.Model):
    """
    Koşul grupları - AND/OR mantığı için
    Örnek: (Grup1 AND Grup2) OR Grup3
    """

    GROUP_TYPE_CHOICES = [
        ('AND', 'Tümü Sağlanmalı (AND)'),
        ('OR', 'Herhangi Biri Sağlanmalı (OR)'),
    ]

    config = models.ForeignKey(
        'TriggerConfig',
        on_delete=models.CASCADE,
        related_name='condition_groups',
        verbose_name=_("Tetikleme")
    )

    group_type = models.CharField(
        max_length=3,
        choices=GROUP_TYPE_CHOICES,
        default='AND',
        verbose_name=_("Grup Tipi")
    )

    group_order = models.IntegerField(
        default=0,
        verbose_name=_("Grup Sırası"),
        help_text=_("Parantez mantığı için öncelik")
    )

    class Meta:
        db_table = 'trigger_condition_group'
        verbose_name = _("Koşul Grubu")
        verbose_name_plural = _("Koşul Grupları")
        ordering = ['group_order']

    def __str__(self):
        return f"{self.config.trigger_name} - Grup {self.group_order} ({self.group_type})"


class TriggerCondition(models.Model):
    """
    Tekil koşul tanımı
    Örnek: payload.j wl_table.k kolonunda yok mu?
    """

    CONDITION_TYPE_CHOICES = [
        ('field_comparison', 'Alan Karşılaştırma'),
        ('field_exists_in_table', 'Tabloda Var mı?'),
        ('field_not_exists_in_table', 'Tabloda Yok mu?'),
        ('field_regex', 'Regex Kontrolü'),
        ('custom_expression', 'Özel Expression'),
    ]

    OPERATOR_CHOICES = [
        ('equals', 'Eşittir (=)'),
        ('not_equals', 'Eşit Değil (!=)'),
        ('greater_than', 'Büyüktür (>)'),
        ('less_than', 'Küçüktür (<)'),
        ('greater_equal', 'Büyük veya Eşit (>=)'),
        ('less_equal', 'Küçük veya Eşit (<=)'),
        ('between', 'Arasında (Between)'),
        ('contains', 'İçerir'),
        ('not_contains', 'İçermez'),
        ('starts_with', 'İle Başlar'),
        ('ends_with', 'İle Biter'),
        ('in_list', 'Listede Var'),
        ('not_in_list', 'Listede Yok'),
        ('is_null', 'Boş'),
        ('is_not_null', 'Dolu'),
    ]

    COMPARISON_TYPE_CHOICES = [
        ('static_value', 'Sabit Değer'),
        ('table_column', 'Tablo Kolonu'),
        ('payload_field', 'Payload Alanı'),
        ('aggregate_query', 'Tablo Sorgusu (Say/Topla)'),
    ]

    AGGREGATE_TYPE_CHOICES = [
        ('count', 'Kayıt Say (COUNT)'),
        ('sum', 'Topla (SUM)'),
        ('avg', 'Ortalama Al (AVG)'),
        ('min', 'En Küçük Değer (MIN)'),
        ('max', 'En Büyük Değer (MAX)'),
    ]

    TRANSFORM_CHOICES = [
        ('trim', 'Boşlukları Temizle'),
        ('uppercase', 'Büyük Harfe Çevir'),
        ('lowercase', 'Küçük Harfe Çevir'),
        ('strip_special', 'Özel Karakterleri Kaldır'),
    ]

    group = models.ForeignKey(
        'TriggerConditionGroup',
        on_delete=models.CASCADE,
        related_name='conditions',
        verbose_name=_("Koşul Grubu")
    )

    condition_order = models.IntegerField(
        default=0,
        verbose_name=_("Koşul Sırası")
    )

    # Koşul Tipi
    condition_type = models.CharField(
        max_length=30,
        choices=CONDITION_TYPE_CHOICES,
        verbose_name=_("Koşul Tipi")
    )

    # Payload Field (JSON path)
    payload_field_path = models.CharField(
        max_length=200,
        verbose_name=_("Payload Alan Yolu"),
        help_text=_("Örn: j, data.user.id, items.0.name")
    )

    # Operatör (field_comparison için)
    operator = models.CharField(
        max_length=20,
        choices=OPERATOR_CHOICES,
        null=True,
        blank=True,
        verbose_name=_("Operatör")
    )

    # Karşılaştırma Değeri
    comparison_value = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Karşılaştırma Değeri")
    )

    # Tablo Kontrolü
    check_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='trigger_conditions',
        verbose_name=_("Kontrol Tablosu"),
        help_text=_("Kontrol edilecek tablo (wl, sg gibi)")
    )

    check_table_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Kontrol Kolonu"),
        help_text=_("Kontrol edilecek kolon adı")
    )

    # Regex Pattern
    regex_pattern = models.CharField(
        max_length=500,
        null=True,
        blank=True,
        verbose_name=_("Regex Pattern")
    )

    # Field Transformation
    transform_before_check = models.CharField(
        max_length=50,
        null=True,
        blank=True,
        choices=TRANSFORM_CHOICES,
        verbose_name=_("Kontrol Öncesi Dönüşüm")
    )

    # Gelişmiş Karşılaştırma (Alan Karşılaştırma için)
    # Karşılaştırma değerinin tipi (kolon, payload, sabit)
    comparison_type = models.CharField(
        max_length=20,
        choices=COMPARISON_TYPE_CHOICES,
        null=True,
        blank=True,
        verbose_name=_("Karşılaştırma Tipi"),
        help_text=_("Karşılaştırma değeri nereden gelecek?")
    )

    # Karşılaştırma için tablo
    comparison_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='comparison_conditions',
        verbose_name=_("Karşılaştırma Tablosu"),
        help_text=_("Karşılaştırma için kullanılacak tablo")
    )

    # Karşılaştırma için kolon
    comparison_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Karşılaştırma Kolonu"),
        help_text=_("Karşılaştırma için kullanılacak kolon")
    )

    # Karşılaştırma için payload field
    comparison_payload_field = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Karşılaştırma Payload Alanı"),
        help_text=_("Karşılaştırma için kullanılacak payload alanı")
    )

    # Between operatörü için ikinci değer (Max)
    comparison_type_max = models.CharField(
        max_length=20,
        choices=COMPARISON_TYPE_CHOICES,
        null=True,
        blank=True,
        verbose_name=_("Max Karşılaştırma Tipi"),
        help_text=_("Between için max değer nereden gelecek?")
    )

    comparison_value_max = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Max Karşılaştırma Değeri"),
        help_text=_("Between için max sabit değer")
    )

    comparison_table_max = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='comparison_conditions_max',
        verbose_name=_("Max Karşılaştırma Tablosu")
    )

    comparison_column_max = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Max Karşılaştırma Kolonu"),
        help_text=_("Between için max kolon")
    )

    comparison_payload_field_max = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Max Karşılaştırma Payload Alanı"),
        help_text=_("Between için max payload alanı")
    )

    # ==================== AGGREGATE QUERY FIELDS (YENİ) ====================
    # Aggregate sorgu konfigürasyonu
    aggregate_type = models.CharField(
        max_length=20,
        choices=AGGREGATE_TYPE_CHOICES,
        null=True,
        blank=True,
        verbose_name=_("Aggregate Tipi"),
        help_text=_("COUNT, SUM, AVG, MIN, MAX")
    )

    aggregate_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='aggregate_conditions',
        verbose_name=_("Aggregate Tablosu"),
        help_text=_("Hangi tablo üzerinde aggregate yapılacak")
    )

    aggregate_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Aggregate Kolonu"),
        help_text=_("SUM/AVG/MIN/MAX için hangi kolon kullanılacak")
    )

    # Aggregate query filtreleri (JSONField)
    aggregate_filters = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Aggregate Filtreleri"),
        help_text=_("Hangi kayıtlar say/topla yapılacak? [{'column': 'status', 'operator': 'equals', 'value_source': 'static', 'value': 'active'}]")
    )

    # ==================== GÜNLÜK KAYIT KONTROL AYARLARI (YENİ) ====================
    # Sadece günlük kayıtlara mı bakılacak?
    check_daily_only = models.BooleanField(
        default=False,
        verbose_name=_("Sadece Günlük Kayıtlar"),
        help_text=_("Sadece bugün oluşturulan kayıtlara mı bakılsın?")
    )

    # Günlük kontrolü için hangi kolon kullanılacak (default: created_at)
    daily_check_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        default='created_at',
        verbose_name=_("Günlük Kontrol Kolonu"),
        help_text=_("Günlük kayıt kontrolü için hangi tarih kolonu kullanılacak? (default: created_at)")
    )

    # ==================== ZAMAN ARALIĞI KONTROL AYARLARI (YENİ) ====================
    # Payload'dan alınan zaman değeri için key
    time_range_payload_key = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Zaman Aralığı Payload Key"),
        help_text=_("Payload'dan alınacak zaman değeri için key (örn: event_time)")
    )

    # Zaman aralığı kontrolü için tablo
    time_range_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='time_range_conditions',
        verbose_name=_("Zaman Aralığı Tablosu"),
        help_text=_("Başlangıç ve bitiş zamanı kolonlarının olduğu tablo")
    )

    # Başlangıç zamanı kolonu
    time_range_start_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Başlangıç Zamanı Kolonu"),
        help_text=_("Başlangıç zamanını içeren kolon adı")
    )

    # Bitiş zamanı kolonu
    time_range_end_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Bitiş Zamanı Kolonu"),
        help_text=_("Bitiş zamanını içeren kolon adı")
    )

    # Zaman aralığı tablosunda arama yapılacak kolon (örn: plaka)
    time_range_lookup_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Zaman Aralığı Arama Kolonu"),
        help_text=_("Zaman aralığı tablosunda payload değerinin aranacağı kolon (örn: plaka)")
    )

    # ==================== COUNT HEDEF DEĞERİ (YENİ) ====================
    # COUNT sonucunun karşılaştırılacağı hedef değer nereden gelecek?
    count_target_value_source = models.CharField(
        max_length=20,
        choices=COMPARISON_TYPE_CHOICES,
        null=True,
        blank=True,
        verbose_name=_("Count Hedef Değer Kaynağı"),
        help_text=_("COUNT sonucu neyle karşılaştırılacak? (static, table_column, payload_field)")
    )

    # COUNT için hedef sabit değer
    count_target_value = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("Count Hedef Değeri"),
        help_text=_("COUNT sonucu bu değerle karşılaştırılacak (static için)")
    )

    # COUNT için hedef tablo
    count_target_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='count_target_conditions',
        verbose_name=_("Count Hedef Tablo"),
        help_text=_("COUNT karşılaştırması için kullanılacak tablo")
    )

    # COUNT için hedef kolon
    count_target_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Count Hedef Kolon"),
        help_text=_("COUNT karşılaştırması için kullanılacak kolon")
    )

    # COUNT için hedef payload field
    count_target_payload_field = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Count Hedef Payload Alanı"),
        help_text=_("COUNT karşılaştırması için kullanılacak payload alanı")
    )

    # COUNT hedef değeri için offset (t+1 hesaplaması)
    count_target_offset = models.IntegerField(
        null=True,
        blank=True,
        default=0,
        verbose_name=_("Count Hedef Offset"),
        help_text=_("Hedef değere eklenecek sayı (örn: t+1 için 1)")
    )

    # COUNT hedef tablosunda arama yapılacak kolon (check_table_column'dan farklı olabilir)
    count_target_lookup_column = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        verbose_name=_("Count Hedef Arama Kolonu"),
        help_text=_("Hedef tabloda payload değerinin aranacağı kolon (örn: plaka_1). "
                    "Belirtilmezse check_table_column kullanılır.")
    )

    # ==================== ÇOKLU TABLO VALİDASYONU (YENİ) ====================
    # Ek tablo kontrolleri (OR mantığı ile)
    additional_check_tables = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Ek Kontrol Tabloları"),
        help_text=_("OR mantığıyla kontrol edilecek ek tablolar. [{'table': 5, 'column': 'plaka'}]")
    )

    class Meta:
        db_table = 'trigger_condition'
        verbose_name = _("Koşul")
        verbose_name_plural = _("Koşullar")
        ordering = ['condition_order']

    def __str__(self):
        return f"{self.group.config.trigger_name} - Koşul {self.condition_order}"


class TriggerAction(models.Model):
    """
    Tetikleme aksiyonları
    Koşullar sağlandığında yapılacak işlemler
    """

    ACTION_TYPE_CHOICES = [
        ('show_popup', 'Popup Göster'),
        ('send_email', 'Email Gönder'),
        ('send_sms', 'SMS Gönder'),
        ('log_message', 'Log Kaydet'),
        ('call_webhook', 'Webhook Çağır'),
        ('update_record', 'Kayıt Güncelle'),
        ('update_database', 'Veritabanı Güncelle (UPDATE)'),
        ('insert_database', 'Veritabanına Kayıt Ekle (INSERT)'),
    ]

    LOG_LEVEL_CHOICES = [
        ('DEBUG', 'Debug'),
        ('INFO', 'Info'),
        ('WARNING', 'Warning'),
        ('ERROR', 'Error'),
        ('CRITICAL', 'Critical'),
    ]

    config = models.ForeignKey(
        'TriggerConfig',
        on_delete=models.CASCADE,
        related_name='actions',
        verbose_name=_("Tetikleme")
    )

    action_type = models.CharField(
        max_length=20,
        choices=ACTION_TYPE_CHOICES,
        verbose_name=_("Aksiyon Tipi")
    )

    action_order = models.IntegerField(
        default=0,
        verbose_name=_("Aksiyon Sırası"),
        help_text=_("Hangi aksiyon önce çalışsın")
    )

    # Popup Konfigürasyonu
    popup_template = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Popup Şablonu"),
        help_text=_("Dinamik template: {j} kaçak giriş yaptı!")
    )

    popup_title = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Popup Başlığı")
    )

    popup_auto_close = models.IntegerField(
        default=0,
        verbose_name=_("Otomatik Kapanma (sn)"),
        help_text=_("0 = otomatik kapanmaz")
    )

    # Email Konfigürasyonu
    email_template = models.ForeignKey(
        'EmailTemplate',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='trigger_actions',
        verbose_name=_("Email Şablonu")
    )

    email_recipients = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("Email Alıcıları"),
        help_text=_("['admin@example.com']")
    )

    email_subject = models.CharField(
        max_length=200,
        null=True,
        blank=True,
        verbose_name=_("Email Konusu")
    )

    email_body_template = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Email İçerik Şablonu")
    )

    # SMS Konfigürasyonu
    sms_template = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("SMS Şablonu")
    )

    sms_recipients = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("SMS Alıcıları"),
        help_text=_("['+905551234567']")
    )

    # Log Konfigürasyonu
    log_level = models.CharField(
        max_length=10,
        choices=LOG_LEVEL_CHOICES,
        default='WARNING',
        verbose_name=_("Log Seviyesi")
    )

    log_message_template = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Log Mesaj Şablonu"),
        help_text=_("Kaçak giriş: {j}")
    )

    # Webhook Konfigürasyonu
    webhook_url = models.URLField(
        null=True,
        blank=True,
        verbose_name=_("Webhook URL")
    )

    webhook_payload_template = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Webhook Payload Şablonu")
    )

    # ==================== DATABASE UPDATE FIELDS (YENİ) ====================
    # Veritabanı güncelleme konfigürasyonu
    update_target_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='update_actions',
        verbose_name=_("Güncellenecek Tablo"),
        help_text=_("Hangi tablo güncellenecek?")
    )

    # Güncellenecek alanlar ve değerleri
    update_fields = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("Güncellenecek Alanlar"),
        help_text=_("{'status': {'value_source': 'static', 'value': 'v'}, 'updated_at': {'value_source': 'computed', 'value': 'NOW()'}}")
    )

    # WHERE clause filtreleri
    update_where_conditions = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("UPDATE WHERE Koşulları"),
        help_text=_("[{'column': 'id', 'operator': 'equals', 'value_source': 'payload', 'value': 'record_id'}]")
    )

    # INSERT için alanlar
    insert_fields = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("INSERT Alanları"),
        help_text=_("Eklenecek kayıt alanları ve değerleri")
    )

    class Meta:
        db_table = 'trigger_action'
        verbose_name = _("Aksiyon")
        verbose_name_plural = _("Aksiyonlar")
        ordering = ['action_order']

    def __str__(self):
        return f"{self.config.trigger_name} - {self.get_action_type_display()}"


class TriggerLog(models.Model):
    """
    Tetikleme execution logları
    Her tetikleme çalıştırıldığında kayıt tutar
    """

    STATUS_CHOICES = [
        ('success', 'Başarılı'),
        ('partial_success', 'Kısmi Başarı'),
        ('failed', 'Başarısız'),
        ('skipped', 'Atlandı'),
    ]

    config = models.ForeignKey(
        'TriggerConfig',
        on_delete=models.SET_NULL,
        null=True,
        related_name='execution_logs',
        verbose_name=_("Tetikleme")
    )

    integration = models.ForeignKey(
        'IntegrationConfig',
        on_delete=models.SET_NULL,
        null=True,
        verbose_name=_("Entegrasyon")
    )

    triggered_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_("Tetiklenme Zamanı")
    )

    # Payload ve Sonuçlar
    payload = models.JSONField(
        verbose_name=_("Gelen Payload"),
        help_text=_("Webhook'tan gelen tam veri")
    )

    conditions_result = models.JSONField(
        verbose_name=_("Koşul Sonuçları"),
        help_text=_("Her koşulun sonucu")
    )

    final_result = models.BooleanField(
        verbose_name=_("Nihai Sonuç"),
        help_text=_("Tetiklendi mi?")
    )

    actions_taken = models.JSONField(
        default=list,
        verbose_name=_("Alınan Aksiyonlar"),
        help_text=_("Çalıştırılan aksiyonlar ve sonuçları")
    )

    # Durum
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        verbose_name=_("Durum")
    )

    error_message = models.TextField(
        null=True,
        blank=True,
        verbose_name=_("Hata Mesajı")
    )

    # Performans
    execution_time_ms = models.IntegerField(
        verbose_name=_("Çalışma Süresi (ms)"),
        help_text=_("Milisaniye cinsinden execution süresi")
    )

    class Meta:
        db_table = 'trigger_log'
        verbose_name = _("Tetikleme Logu")
        verbose_name_plural = _("Tetikleme Logları")
        ordering = ['-triggered_at']
        indexes = [
            models.Index(fields=['-triggered_at']),
            models.Index(fields=['config', '-triggered_at']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        config_name = self.config.trigger_name if self.config else "Deleted"
        return f"{config_name} - {self.triggered_at.strftime('%Y-%m-%d %H:%M')}"


class TriggerRateLimit(models.Model):
    """
    Rate limiting için cache tablosu
    Dakika bazında tetikleme sayısını takip eder
    """

    config = models.ForeignKey(
        'TriggerConfig',
        on_delete=models.CASCADE,
        verbose_name=_("Tetikleme")
    )

    window_start = models.DateTimeField(
        verbose_name=_("Zaman Dilimi Başlangıcı")
    )

    trigger_count = models.IntegerField(
        default=0,
        verbose_name=_("Tetikleme Sayısı")
    )

    class Meta:
        db_table = 'trigger_rate_limit'
        verbose_name = _("Rate Limit")
        verbose_name_plural = _("Rate Limitler")
        unique_together = ['config', 'window_start']
        indexes = [
            models.Index(fields=['config', 'window_start']),
        ]

    def __str__(self):
        return f"{self.config.trigger_name} - {self.window_start} ({self.trigger_count})"


class PDFTemplate(models.Model):
    """
    PDF Template for customizing PDF exports
    Stores all styling and configuration for PDF generation
    """
    TEMPLATE_TYPES = [
        ('table_pdf', 'Tablo PDF'),
        ('report_pdf', 'Rapor PDF'),
    ]
    
    PAGE_SIZES = [
        ('A4', 'A4'),
        ('A3', 'A3'),
        ('LETTER', 'Letter'),
    ]
    
    ORIENTATIONS = [
        ('portrait', 'Dikey'),
        ('landscape', 'Yatay'),
    ]
    
    FONT_FAMILIES = [
        ('DejaVuSans', 'DejaVu Sans'),
        ('Helvetica', 'Helvetica'),
        ('Times', 'Times New Roman'),
        ('Courier', 'Courier'),
    ]
    
    # Basic Info
    name = models.CharField(
        max_length=200,
        verbose_name=_("Template Adı"),
        help_text=_("Örn: Varsayılan Tablo, Resmi Rapor")
    )
    
    template_type = models.CharField(
        max_length=20,
        choices=TEMPLATE_TYPES,
        default='table_pdf',
        verbose_name=_("Template Tipi")
    )
    
    is_default = models.BooleanField(
        default=False,
        verbose_name=_("Varsayılan Template"),
        help_text=_("Bu template varsayılan olarak kullanılsın mı?")
    )
    
    # Page Settings
    page_size = models.CharField(
        max_length=20,
        choices=PAGE_SIZES,
        default='A4',
        verbose_name=_("Sayfa Boyutu")
    )
    
    orientation = models.CharField(
        max_length=20,
        choices=ORIENTATIONS,
        default='landscape',
        verbose_name=_("Sayfa Yönü")
    )
    
    margin_top = models.IntegerField(
        default=30,
        verbose_name=_("Üst Margin (pt)")
    )
    
    margin_bottom = models.IntegerField(
        default=18,
        verbose_name=_("Alt Margin (pt)")
    )
    
    margin_left = models.IntegerField(
        default=20,
        verbose_name=_("Sol Margin (pt)")
    )
    
    margin_right = models.IntegerField(
        default=20,
        verbose_name=_("Sağ Margin (pt)")
    )
    
    # Header Settings
    header_enabled = models.BooleanField(
        default=False,
        verbose_name=_("Başlık Göster")
    )
    
    header_text = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Başlık Metni"),
        help_text=_("Boş bırakılırsa tablo adı kullanılır")
    )
    
    header_font_size = models.IntegerField(
        default=20,
        verbose_name=_("Başlık Font Boyutu")
    )
    
    header_color = models.CharField(
        max_length=7,
        default='#1a1a1a',
        verbose_name=_("Başlık Rengi"),
        help_text=_("Hex renk kodu (örn: #1a1a1a)")
    )
    
    logo_url = models.URLField(
        blank=True,
        verbose_name=_("Logo URL"),
        help_text=_("Logo resmi URL'si")
    )
    
    company_info = models.TextField(
        blank=True,
        verbose_name=_("Şirket Bilgileri"),
        help_text=_("Adres, telefon vb.")
    )
    
    # Table Header Styles
    table_header_bg_color = models.CharField(
        max_length=7,
        default='#4A90E2',
        verbose_name=_("Tablo Başlık Arkaplan Rengi")
    )
    
    table_header_text_color = models.CharField(
        max_length=7,
        default='#FFFFFF',
        verbose_name=_("Tablo Başlık Metin Rengi")
    )
    
    table_header_font_size = models.IntegerField(
        default=7,
        verbose_name=_("Tablo Başlık Font Boyutu")
    )
    
    # Table Data Styles
    table_data_font_size = models.IntegerField(
        default=6,
        verbose_name=_("Tablo Veri Font Boyutu")
    )
    
    table_data_text_color = models.CharField(
        max_length=7,
        default='#000000',
        verbose_name=_("Tablo Veri Metin Rengi")
    )
    
    table_row_bg_color_1 = models.CharField(
        max_length=7,
        default='#FFFFFF',
        verbose_name=_("Satır Arkaplan Rengi 1")
    )
    
    table_row_bg_color_2 = models.CharField(
        max_length=7,
        default='#F5F5F5',
        verbose_name=_("Satır Arkaplan Rengi 2")
    )
    
    table_border_width = models.FloatField(
        default=0.5,
        verbose_name=_("Tablo Kenar Kalınlığı")
    )
    
    table_border_color = models.CharField(
        max_length=7,
        default='#808080',
        verbose_name=_("Tablo Kenar Rengi")
    )
    
    table_cell_padding_top = models.IntegerField(
        default=4,
        verbose_name=_("Hücre Üst Padding")
    )
    
    table_cell_padding_bottom = models.IntegerField(
        default=4,
        verbose_name=_("Hücre Alt Padding")
    )
    
    table_cell_padding_left = models.IntegerField(
        default=3,
        verbose_name=_("Hücre Sol Padding")
    )
    
    table_cell_padding_right = models.IntegerField(
        default=3,
        verbose_name=_("Hücre Sağ Padding")
    )

    # Alternating Row Colors
    table_row_alternating_colors = models.BooleanField(
        default=True,
        verbose_name=_("Alternatif Satır Renkleri")
    )

    table_row_bg_color_1 = models.CharField(
        max_length=7,
        default='#FFFFFF',
        verbose_name=_("1. Satır Arkaplan Rengi")
    )

    table_row_bg_color_2 = models.CharField(
        max_length=7,
        default='#F5F5F5',
        verbose_name=_("2. Satır Arkaplan Rengi")
    )

    # Footer Settings
    footer_enabled = models.BooleanField(
        default=False,
        verbose_name=_("Footer Göster")
    )
    
    footer_show_page_number = models.BooleanField(
        default=True,
        verbose_name=_("Sayfa Numarası Göster")
    )
    
    footer_show_datetime = models.BooleanField(
        default=True,
        verbose_name=_("Tarih/Saat Göster")
    )
    
    footer_custom_text = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Footer Özel Metin")
    )
    
    footer_font_size = models.IntegerField(
        default=8,
        verbose_name=_("Footer Font Boyutu")
    )
    
    # Font Settings
    font_family = models.CharField(
        max_length=50,
        choices=FONT_FAMILIES,
        default='DejaVuSans',
        verbose_name=_("Font Ailesi")
    )
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name=_("Oluşturan")
    )
    
    class Meta:
        db_table = 'pdf_template'
        verbose_name = _("PDF Template")
        verbose_name_plural = _("PDF Template'ler")
        ordering = ['-is_default', 'name']
    
    def __str__(self):
        default_badge = " (Varsayılan)" if self.is_default else ""
        return f"{self.name}{default_badge}"
    
    def save(self, *args, **kwargs):
        # If this is set as default, unset all other defaults for this type
        if self.is_default:
            PDFTemplate.objects.filter(
                template_type=self.template_type,
                is_default=True
            ).exclude(id=self.id).update(is_default=False)
        super().save(*args, **kwargs)


# TABLE RELATIONSHIPS SYSTEM
class TableRelationship(models.Model):
    """
    Defines persistent Foreign Key relationships between parent tables.
    Creates real database constraints with CASCADE delete.

    Example:
    - Source Table: customers (id)
    - Target Table: orders (customer_id)
    - Relationship: 1-to-Many
    - On Delete: CASCADE

    When a customer is deleted, all their orders are automatically deleted.
    """

    RELATIONSHIP_TYPE_CHOICES = [
        ('one_to_many', 'One-to-Many (1:N)'),
        ('many_to_many', 'Many-to-Many (M:N)'),
    ]

    ON_DELETE_CHOICES = [
        ('CASCADE', 'CASCADE - Delete related records'),
        ('SET_NULL', 'SET NULL - Keep record, clear FK'),
        ('PROTECT', 'PROTECT - Prevent deletion'),
        ('RESTRICT', 'RESTRICT - Prevent if relations exist'),
    ]

    # Basic Info
    name = models.CharField(
        max_length=200,
        verbose_name=_("Relationship Name"),
        help_text=_("Descriptive name (e.g., 'Customer Orders')")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description"),
        help_text=_("What this relationship represents")
    )

    # Relationship Definition
    relationship_type = models.CharField(
        max_length=20,
        choices=RELATIONSHIP_TYPE_CHOICES,
        default='one_to_many',
        verbose_name=_("Relationship Type")
    )

    # Source Table (the "parent" / "one" side)
    source_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='outgoing_relationships',
        verbose_name=_("Source Table"),
        help_text=_("The table containing the primary key (parent/one side)")
    )

    source_column = models.CharField(
        max_length=100,
        verbose_name=_("Source Column"),
        help_text=_("Column in source table (usually 'id')"),
        default='id'
    )

    # Target Table (the "child" / "many" side)
    target_table = models.ForeignKey(
        'TableMetadata',
        on_delete=models.CASCADE,
        related_name='incoming_relationships',
        verbose_name=_("Target Table"),
        help_text=_("The table containing the foreign key (child/many side)")
    )

    target_column = models.CharField(
        max_length=100,
        blank=True,
        default='',
        verbose_name=_("Target Column"),
        help_text=_("Foreign key column name (e.g., 'customer_id'). Auto-generated for M:N.")
    )

    # For Many-to-Many relationships
    junction_table_name = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name=_("Junction Table Name"),
        help_text=_("Auto-generated for M:N relationships (e.g., 'customer_products')")
    )

    # Cascade Behavior
    on_delete = models.CharField(
        max_length=20,
        choices=ON_DELETE_CHOICES,
        default='CASCADE',
        verbose_name=_("On Delete Behavior"),
        help_text=_("What happens when source record is deleted")
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Active"),
        help_text=_("If False, relationship exists in metadata but not in DB")
    )

    is_applied_to_db = models.BooleanField(
        default=False,
        verbose_name=_("Applied to Database"),
        help_text=_("True if FK constraint exists in actual database")
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        'auth.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name=_("Created By")
    )

    class Meta:
        db_table = 'table_relationships'
        verbose_name = _("Table Relationship")
        verbose_name_plural = _("Table Relationships")
        unique_together = [
            ('source_table', 'target_table', 'target_column'),
        ]
        ordering = ['source_table__display_name', 'target_table__display_name']

    def __str__(self):
        return f"{self.source_table.display_name} → {self.target_table.display_name} ({self.get_relationship_type_display()})"

    def get_relationship_display(self):
        """Human-readable relationship representation"""
        if self.relationship_type == 'one_to_many':
            return f"{self.source_table.display_name}.{self.source_column} ← {self.target_table.display_name}.{self.target_column}"
        else:
            return f"{self.source_table.display_name} ↔ {self.target_table.display_name} (via {self.junction_table_name})"

    def save(self, *args, **kwargs):
        # Auto-generate junction table name for M:N relationships
        if self.relationship_type == 'many_to_many':
            if not self.junction_table_name:
                self.junction_table_name = f"{self.source_table.table_name}_{self.target_table.table_name}"
            # Auto-generate target_column for M:N if not provided
            if not self.target_column:
                self.target_column = f"{self.target_table.table_name}_id"
        super().save(*args, **kwargs)
