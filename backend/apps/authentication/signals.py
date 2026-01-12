"""
Authentication Signals
Auto-cleanup for dynamic permissions
"""
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from .models import TablePermission, ButtonPermission


# ============================================================================
# TABLE METADATA SIGNALS
# ============================================================================

@receiver(post_delete, sender='metadata.TableMetadata')
def cleanup_table_permissions(sender, instance, **kwargs):
    """
    When a table is deleted, remove all related table permissions
    This ensures the dynamic system stays clean
    """
    table_name = instance.table_name
    deleted_count = TablePermission.objects.filter(table_name=table_name).delete()[0]
    print(f"[SIGNAL] Table '{table_name}' deleted → Cleaned up {deleted_count} table permissions")


# ============================================================================
# BUTTON METADATA SIGNALS
# ============================================================================

@receiver(post_delete, sender='metadata.ButtonMetadata')
def cleanup_button_permissions(sender, instance, **kwargs):
    """
    When a button is deleted, remove all related button permissions
    This ensures the dynamic system stays clean
    """
    button_id = instance.id
    button_name = instance.button_name
    deleted_count = ButtonPermission.objects.filter(button_id=button_id).delete()[0]
    print(f"[SIGNAL] Button '{button_name}' (ID: {button_id}) deleted → Cleaned up {deleted_count} button permissions")


# ============================================================================
# BUTTON METADATA UPDATE SIGNALS
# ============================================================================

@receiver(post_save, sender='metadata.ButtonMetadata')
def update_button_permissions_name(sender, instance, created, **kwargs):
    """
    When a button name is updated, update all related button permissions
    This keeps button_name field in sync
    """
    if not created:
        button_id = instance.id
        button_name = instance.button_name
        updated_count = ButtonPermission.objects.filter(button_id=button_id).update(
            button_name=button_name
        )
        if updated_count > 0:
            print(f"[SIGNAL] Button '{button_name}' updated → Synced {updated_count} button permissions")
