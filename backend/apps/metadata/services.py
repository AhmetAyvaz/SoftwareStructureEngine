"""
Integration Service
Handles dynamic data sourcing from Python functions and external APIs
"""
import importlib
import json
import os
from typing import Dict, Any, List, Optional
from django.core.exceptions import ValidationError
from .models import ColumnMetadata, TableMetadata


class IntegrationService:
    """
    Service for integrating external data sources with table columns.
    Supports: manual input, auto functions, external readonly, dynamic selects
    """

    def __init__(self, table_name: str, db_alias: str = 'default'):
        """Initialize integration service for a specific table"""
        self.table_name = table_name
        self.db_alias = db_alias

        try:
            self.table_metadata = TableMetadata.objects.get(table_name=table_name)
        except TableMetadata.DoesNotExist:
            raise ValidationError(f"Table '{table_name}' metadata not found")

        self.columns = list(self.table_metadata.columns.all())

    def get_integration_columns(self) -> Dict[str, List[ColumnMetadata]]:
        """
        Group columns by their data source type.
        Returns dict with keys: manual, auto_func, external_readonly, dynamic_select, auto_timestamp
        """
        grouped = {
            'manual': [],
            'auto_func': [],
            'external_readonly': [],
            'dynamic_select': [],
            'auto_timestamp': []
        }

        for column in self.columns:
            data_source = column.data_source or 'manual'
            if data_source in grouped:
                grouped[data_source].append(column)

        return grouped

    def execute_function(self, function_name: str, row_id: Optional[int] = None,
                        user_data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Execute a Python function from kolonentegrasyonlari.py, ozelbutonolustur.py or entegrasyon.py

        Args:
            function_name: Name of the function to call
            row_id: Optional row ID for context
            user_data: Optional user input data

        Returns:
            Dict with function response data
        """
        # Try importing in order: kolonentegrasyonlari -> ozelbutonolustur -> entegrasyon
        function = None
        source_module = None

        # 1. kolonentegrasyonlari.py (kolonlar için - ÖNCELİKLİ)
        try:
            column_functions = importlib.import_module('kolonentegrasyonlari')
            function = getattr(column_functions, function_name, None)
            if function:
                source_module = 'kolonentegrasyonlari.py'
        except (ImportError, AttributeError):
            pass

        # 2. ozelbutonolustur.py (butonlar için)
        if not function:
            try:
                button_functions = importlib.import_module('ozelbutonolustur')
                function = getattr(button_functions, function_name, None)
                if function:
                    source_module = 'ozelbutonolustur.py'
            except (ImportError, AttributeError):
                pass

        # 3. entegrasyon.py (eski/legacy)
        if not function:
            try:
                integration_functions = importlib.import_module('entegrasyon')
                function = getattr(integration_functions, function_name, None)
                if function:
                    source_module = 'entegrasyon.py'
            except (ImportError, AttributeError):
                pass

        if not function:
            raise ValidationError(
                f"Function '{function_name}' not found in kolonentegrasyonlari.py, "
                f"ozelbutonolustur.py or entegrasyon.py"
            )

        # Prepare request data
        request_data = {
            'table_name': self.table_name,
            'row_id': row_id,
            'user_data': user_data or {},
            'db_alias': self.db_alias
        }

        # Execute function
        try:
            result = function(row_id, request_data, self.db_alias)

            # Handle different return formats
            if isinstance(result, dict):
                return result.get('data', result)
            else:
                return {'value': result}

        except Exception as e:
            raise ValidationError(f"Error executing function '{function_name}': {str(e)}")

    def map_external_data(self, column: ColumnMetadata, external_data: Dict[str, Any]) -> Any:
        """
        Map external API/function data to column using field_mapping configuration.

        Args:
            column: Column metadata with field_mapping
            external_data: Response data from function/API

        Returns:
            Mapped value for this column
        """
        if not column.field_mapping:
            # No mapping defined, try to find matching key
            return external_data.get(column.column_name)

        # Use field_mapping to extract value
        if isinstance(column.field_mapping, dict):
            # Format: {'api_key': 'column_name'} or {'api_key': 'this_column'}
            for api_key, col_name in column.field_mapping.items():
                if col_name == column.column_name or col_name == 'value':
                    # Support nested keys with dot notation (e.g., "data.temperature")
                    value = self._get_nested_value(external_data, api_key)
                    if value is not None:
                        return value

        return None

    def _get_nested_value(self, data: Dict[str, Any], key_path: str) -> Any:
        """
        Get value from nested dict using dot notation.
        Example: "data.temperature" from {"data": {"temperature": 25}}
        """
        keys = key_path.split('.')
        value = data

        for key in keys:
            if isinstance(value, dict):
                value = value.get(key)
            else:
                return None

        return value

    def execute_integration(self, integration, row_id: Optional[int] = None,
                           row_data: Optional[Dict[str, Any]] = None) -> Any:
        """
        Execute a single integration and return the extracted value.

        This is the main method for running integrations configured via the Integration model.
        It executes the configured Python function, extracts the value using key_path,
        and updates integration statistics.

        Args:
            integration: Integration model instance
            row_id: Optional row ID for row context (enables use_row_context)
            row_data: Optional row data for context

        Returns:
            Extracted value from integration response using key_path

        Raises:
            ValidationError: If function execution fails and on_error is not configured
        """
        from django.utils import timezone

        try:
            # Execute the Python function
            result = self.execute_function(
                integration.function_name,
                row_id=row_id,
                user_data=row_data
            )

            # Extract value using key_path
            if integration.key_path:
                value = self._get_nested_value(result, integration.key_path)
            else:
                # No key path - return full result
                value = result

            # Update integration statistics
            integration.execution_count = (integration.execution_count or 0) + 1
            integration.last_execution = timezone.now()
            integration.last_error = None
            integration.save(update_fields=['execution_count', 'last_execution', 'last_error'])

            return value

        except Exception as e:
            # Update error statistics
            integration.error_count = (integration.error_count or 0) + 1
            integration.last_error = str(e)
            integration.save(update_fields=['error_count', 'last_error'])

            # Handle error based on integration.on_error setting
            if integration.on_error == 'use_default':
                return integration.error_default_value
            elif integration.on_error == 'retry':
                # For retry, we'll return None for now (retry logic can be added with Celery)
                return None
            elif integration.on_error == 'ignore':
                return None
            else:
                # Re-raise error if no error handling configured
                raise ValidationError(f"Integration '{integration.name}' failed: {str(e)}")

    def merge_data(self, user_data: Dict[str, Any], row_id: Optional[int] = None) -> Dict[str, Any]:
        """
        Merge user input data with auto-filled data from functions.
        This is the main method called before saving a record.

        🆕 YENİ: integration_mapping desteği eklendi
        - Fonksiyon integration_mapping döndürürse direkt integration_id ile eşleştirme yapar

        Args:
            user_data: Data from user form input
            row_id: Optional row ID for updates

        Returns:
            Complete merged data ready for database save
        """
        merged_data = user_data.copy()
        integration_columns = self.get_integration_columns()

        # Track which functions we've already executed (to avoid duplicate calls)
        executed_functions = {}

        # Process AUTO_FUNC columns
        for column in integration_columns['auto_func']:
            if column.source_function:
                try:
                    # Execute function (or reuse if already executed)
                    if column.source_function not in executed_functions:
                        func_result = self.execute_function(
                            column.source_function,
                            row_id=row_id,
                            user_data=user_data
                        )
                        executed_functions[column.source_function] = func_result
                    else:
                        func_result = executed_functions[column.source_function]

                    # 🆕 CHECK FOR integration_mapping (new system)
                    if isinstance(func_result, dict) and 'integration_mapping' in func_result:
                        integration_mapping = func_result['integration_mapping']

                        # Use integration_id to directly map value
                        if column.integration_id and column.integration_id in integration_mapping:
                            mapped_value = integration_mapping[column.integration_id]
                            merged_data[column.column_name] = mapped_value
                            print(f"   [OK] Mapped via integration_id: {column.integration_id} → {column.column_name} = {mapped_value}")
                        else:
                            # Fallback to old field_mapping system
                            mapped_value = self.map_external_data(column, func_result.get('data', func_result))
                            if mapped_value is not None:
                                merged_data[column.column_name] = mapped_value
                    else:
                        # Old system: use field_mapping
                        mapped_value = self.map_external_data(column, func_result)
                        if mapped_value is not None:
                            merged_data[column.column_name] = mapped_value

                except ValidationError as e:
                    print(f"Warning: Auto-fill failed for {column.column_name}: {e}")

        # Process EXTERNAL_READONLY columns
        for column in integration_columns['external_readonly']:
            if column.source_function:
                try:
                    # Execute function (or reuse if already executed)
                    if column.source_function not in executed_functions:
                        func_result = self.execute_function(
                            column.source_function,
                            row_id=row_id,
                            user_data=user_data
                        )
                        executed_functions[column.source_function] = func_result
                    else:
                        func_result = executed_functions[column.source_function]

                    # 🆕 CHECK FOR integration_mapping (new system)
                    if isinstance(func_result, dict) and 'integration_mapping' in func_result:
                        integration_mapping = func_result['integration_mapping']

                        # Use integration_id to directly map value
                        if column.integration_id and column.integration_id in integration_mapping:
                            mapped_value = integration_mapping[column.integration_id]
                            merged_data[column.column_name] = mapped_value
                            print(f"   [OK] Mapped via integration_id: {column.integration_id} → {column.column_name} = {mapped_value}")
                        else:
                            # Fallback to old field_mapping system
                            mapped_value = self.map_external_data(column, func_result.get('data', func_result))
                            if mapped_value is not None:
                                merged_data[column.column_name] = mapped_value
                    else:
                        # Old system: use field_mapping
                        mapped_value = self.map_external_data(column, func_result)
                        if mapped_value is not None:
                            merged_data[column.column_name] = mapped_value

                except ValidationError as e:
                    print(f"Warning: External data fetch failed for {column.column_name}: {e}")

        # Process AUTO_TIMESTAMP columns
        for column in integration_columns['auto_timestamp']:
            from datetime import datetime
            # Always populate with current timestamp (both create and update)
            format_str = column.timestamp_format or '%d/%m/%Y %H:%M:%S'
            current_time = datetime.now().strftime(format_str)
            merged_data[column.column_name] = current_time
            print(f"   [OK] AUTO-TIMESTAMP: {column.column_name} = {current_time} (format: {format_str})")

        return merged_data

    def get_dynamic_select_options(self, column_name: str, search_query: str = '') -> List[Dict[str, Any]]:
        """
        Get dynamic select options for a column from its source function.

        Args:
            column_name: Name of the column
            search_query: Optional search/filter query

        Returns:
            List of {value, label} options
        """
        column = next((c for c in self.columns if c.column_name == column_name), None)

        if not column or column.data_source != 'dynamic_select':
            return []

        if not column.source_function:
            return []

        try:
            # Execute function with search query
            func_result = self.execute_function(
                column.source_function,
                user_data={'search': search_query}
            )

            # Expect function to return list of {value, label} dicts
            if isinstance(func_result, dict) and 'options' in func_result:
                return func_result['options']
            elif isinstance(func_result, list):
                return func_result
            else:
                return []

        except Exception as e:
            print(f"Error fetching dynamic select options: {e}")
            return []

    def get_column_config(self) -> Dict[str, Any]:
        """
        Get full integration configuration for frontend.
        Returns column configurations grouped by data source.
        """
        integration_cols = self.get_integration_columns()

        return {
            'table_name': self.table_name,
            'columns': {
                'manual': [self._serialize_column(c) for c in integration_cols['manual']],
                'auto_func': [self._serialize_column(c) for c in integration_cols['auto_func']],
                'external_readonly': [self._serialize_column(c) for c in integration_cols['external_readonly']],
                'dynamic_select': [self._serialize_column(c) for c in integration_cols['dynamic_select']],
            }
        }

    def _serialize_column(self, column: ColumnMetadata) -> Dict[str, Any]:
        """Serialize column metadata for API response"""
        return {
            'id': column.id,
            'column_name': column.column_name,
            'display_name': column.display_name,
            'data_type': column.data_type,
            'input_type': column.input_type,
            'data_source': column.data_source,
            'source_function': column.source_function,
            'field_mapping': column.field_mapping,
            'is_required': column.is_required,
            'is_visible_in_form': column.is_visible_in_form,
        }


def get_integration_service(table_name: str, db_alias: str = 'default') -> IntegrationService:
    """Factory function to create IntegrationService instance"""
    return IntegrationService(table_name, db_alias)


def get_data_from_json_source(integration, row_id: Optional[int] = None) -> Dict[str, Any]:
    """
    JSON kaynağından veri çeker (hem dosya hem inline JSON desteği).

    Öncelik sırası:
    1. json_file_path (varsa dosyadan oku)
    2. json_data (inline JSON)

    Args:
        integration: Integration model instance
        row_id: Kayıt ID'si (JSON'da key olarak kullanılır)

    Returns:
        Dict: Veri dictionary

    Example JSON format:
        {
            "1": {
                "ahmet": "Kayıt 1 için veri",
                "tunahan": "Kayıt 1 için veri"
            },
            "2": {
                "ahmet": "Kayıt 2 için veri"
            }
        }
    """
    data_source = None

    # 1. Önce dosyadan okumayı dene
    if integration.json_file_path:
        try:
            # Backend klasörünü bul
            from django.conf import settings
            base_dir = settings.BASE_DIR

            file_path = os.path.join(base_dir, integration.json_file_path)

            if os.path.exists(file_path):
                with open(file_path, 'r', encoding='utf-8') as f:
                    data_source = json.load(f)
                print(f"   [OK] JSON dosyadan okundu: {integration.json_file_path}")
            else:
                print(f"   [!] JSON dosya bulunamadı: {file_path}")
        except Exception as e:
            print(f"   [X] JSON dosya okuma hatası: {e}")

    # 2. Dosya yoksa inline JSON'u kullan
    if data_source is None and integration.json_data:
        data_source = integration.json_data
        print(f"   [OK] Inline JSON kullanıldı")

    # 3. Hiçbiri yoksa boş dict dön
    if data_source is None:
        return {}

    # 4. Row ID varsa, o ID'ye ait veriyi al
    if row_id is not None:
        row_key = str(row_id)
        if row_key in data_source:
            return data_source[row_key]
        else:
            print(f"   [!] Row ID {row_id} için veri bulunamadı")
            return {}

    # 5. Row ID yoksa tüm veriyi dön
    return data_source
