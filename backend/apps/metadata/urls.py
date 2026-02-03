"""
URLs for Metadata Engine
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    TableMetadataViewSet, ColumnMetadataViewSet, ButtonMetadataViewSet, DialogMetadataViewSet,
    FieldMetadataViewSet, ActionMappingViewSet, CalculationRuleViewSet, ConditionalRuleViewSet,
    ActionLogViewSet, ErrorLogViewSet, IntegrationViewSet, AppCustomizationViewSet,
    SharedTableGroupViewSet, ColumnOverrideViewSet, ReportMetadataViewSet, ReportJoinViewSet,
    ReportParameterViewSet, SMTPSettingsViewSet, EmailTemplateViewSet, EmailLogViewSet,
    IntegrationConfigViewSet, IntegrationRuleViewSet, IntegrationLogViewSet, IntegrationQueueViewSet,
    DialogRecordMatchViewSet,
    TableMatchingConfigViewSet, TableMatchingRuleViewSet, TableMatchingLogViewSet,
    PopupMetadataViewSet, PopupHistoryViewSet,
    TriggerConfigViewSet, TriggerLogViewSet,
    PDFTemplateViewSet,
    TableRelationshipViewSet,
    webhook_receiver, analyze_table_compatibility, create_shared_table, row_metadata_view, upload_pdf, browse_folders
)

router = DefaultRouter()
router.register(r'tables', TableMetadataViewSet, basename='table-metadata')
router.register(r'columns', ColumnMetadataViewSet, basename='column-metadata')
router.register(r'buttons', ButtonMetadataViewSet, basename='button-metadata')
router.register(r'dialogs', DialogMetadataViewSet, basename='dialog-metadata')
router.register(r'fields', FieldMetadataViewSet, basename='field-metadata')
router.register(r'integrations', IntegrationViewSet, basename='integration')
router.register(r'customization', AppCustomizationViewSet, basename='customization')

# Shared Tables Endpoint
router.register(r'shared-tables', SharedTableGroupViewSet, basename='shared-table-group')

# Column Overrides Endpoint
router.register(r'column-overrides', ColumnOverrideViewSet, basename='column-override')

# Report Management Endpoints
router.register(r'reports', ReportMetadataViewSet, basename='report')
router.register(r'report-joins', ReportJoinViewSet, basename='report-join')
router.register(r'report-parameters', ReportParameterViewSet, basename='report-parameter')

# System Configuration
router.register(r'smtp-settings', SMTPSettingsViewSet, basename='smtp-settings')

# Email Management
router.register(r'email-templates', EmailTemplateViewSet, basename='email-template')
router.register(r'email-logs', EmailLogViewSet, basename='email-log')

# Integration/Webhook System
router.register(r'integration-configs', IntegrationConfigViewSet, basename='integration-config')
router.register(r'integration-rules', IntegrationRuleViewSet, basename='integration-rule')
router.register(r'integration-logs', IntegrationLogViewSet, basename='integration-log')
router.register(r'integration-queue', IntegrationQueueViewSet, basename='integration-queue')

# Dialog Record Matching
router.register(r'dialog-record-matches', DialogRecordMatchViewSet, basename='dialog-record-match')

# Table-to-Table Matching System
router.register(r'table-matchings', TableMatchingConfigViewSet, basename='table-matching')
router.register(r'table-matching-rules', TableMatchingRuleViewSet, basename='table-matching-rule')
router.register(r'table-matching-logs', TableMatchingLogViewSet, basename='table-matching-log')

# Popup System
router.register(r'popups', PopupMetadataViewSet, basename='popup')
router.register(r'popup-history', PopupHistoryViewSet, basename='popup-history')

# Trigger System
router.register(r'triggers', TriggerConfigViewSet, basename='trigger')
router.register(r'trigger-logs', TriggerLogViewSet, basename='trigger-log')

# PDF Template System
router.register(r'pdf-templates', PDFTemplateViewSet, basename='pdf-template')

# Table Relationships System
router.register(r'table-relationships', TableRelationshipViewSet, basename='table-relationship')

# Reactive System Endpoints
router.register(r'action-mappings', ActionMappingViewSet, basename='action-mapping')
router.register(r'calculation-rules', CalculationRuleViewSet, basename='calculation-rule')
router.register(r'conditional-rules', ConditionalRuleViewSet, basename='conditional-rule')
router.register(r'action-logs', ActionLogViewSet, basename='action-log')
router.register(r'error-logs', ErrorLogViewSet, basename='error-log')

urlpatterns = [
    # Shared Table Management (MUST be before router.urls to take precedence)
    path('tables/analyze-compatibility/', analyze_table_compatibility, name='analyze-table-compatibility'),
    path('tables/create-shared-table/', create_shared_table, name='create-shared-table'),
    path('row-metadata/', row_metadata_view, name='row-metadata'),
    # PDF Upload
    path('upload-pdf/', upload_pdf, name='upload-pdf'),
    # Folder Browser
    path('browse-folders/', browse_folders, name='browse-folders'),
    # Webhook Endpoint (unique URL for each integration)
    path('integrations/webhook/<str:token>/', webhook_receiver, name='webhook-receiver'),
    # Router URLs (includes tables/ pattern)
    path('', include(router.urls)),
]
