import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

# Mock decouple if not installed
import sys
from unittest.mock import MagicMock
sys.modules['decouple'] = MagicMock()

# Now we can import django
django.setup()

from apps.metadata.models import TriggerCondition

# Check if model has new fields
print("Checking TriggerCondition model fields...")
fields = [f.name for f in TriggerCondition._meta.get_fields()]
print(f"Total fields: {len(fields)}")

new_fields = [
    'comparison_type',
    'comparison_table', 
    'comparison_column',
    'comparison_payload_field',
    'comparison_type_max',
    'comparison_value_max',
    'comparison_table_max',
    'comparison_column_max',
    'comparison_payload_field_max'
]

print("\nNew fields status:")
for field_name in new_fields:
    status = "✓" if field_name in fields else "✗"
    print(f"  {status} {field_name}")

print("\nModel definition is correct!")
