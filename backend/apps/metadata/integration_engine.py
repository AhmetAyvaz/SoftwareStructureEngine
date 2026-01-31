"""
Integration Rule Engine
Handles matching logic, field transformations, and webhook processing
"""
import re
from datetime import datetime, timedelta
from typing import Any, Dict, List, Tuple, Optional
from django.utils import timezone
from django.apps import apps
from django.db.models import Q
import logging

logger = logging.getLogger(__name__)


class FieldTransformer:
    """
    Field transformation utilities for data cleaning and normalization
    """

    @staticmethod
    def transform_value(value: Any, transformations: List[str]) -> Any:
        """Apply list of transformations to a value"""
        if value is None:
            return value

        result = value

        for transformation in transformations:
            if transformation == 'trim':
                result = FieldTransformer.trim(result)
            elif transformation == 'lowercase':
                result = FieldTransformer.lowercase(result)
            elif transformation == 'uppercase':
                result = FieldTransformer.uppercase(result)
            elif transformation == 'remove_spaces':
                result = FieldTransformer.remove_spaces(result)
            elif transformation == 'remove_special_chars':
                result = FieldTransformer.remove_special_chars(result)
            elif transformation == 'parse_number':
                result = FieldTransformer.parse_number(result)

        return result

    @staticmethod
    def trim(value: Any) -> Any:
        """Remove leading/trailing whitespace"""
        if isinstance(value, str):
            return value.strip()
        return value

    @staticmethod
    def lowercase(value: Any) -> Any:
        """Convert to lowercase"""
        if isinstance(value, str):
            return value.lower()
        return value

    @staticmethod
    def uppercase(value: Any) -> Any:
        """Convert to uppercase"""
        if isinstance(value, str):
            return value.upper()
        return value

    @staticmethod
    def remove_spaces(value: Any) -> Any:
        """Remove all whitespace"""
        if isinstance(value, str):
            return re.sub(r'\s+', '', value)
        return value

    @staticmethod
    def remove_special_chars(value: Any) -> Any:
        """Remove special characters, keep only alphanumeric"""
        if isinstance(value, str):
            return re.sub(r'[^a-zA-Z0-9]', '', value)
        return value

    @staticmethod
    def parse_number(value: Any) -> Any:
        """
        Auto-parse numbers from strings
        Examples: "25000kg" -> 25000, "1,234.56" -> 1234.56
        """
        if isinstance(value, (int, float)):
            return value

        if isinstance(value, str):
            # Remove common separators and units
            cleaned = re.sub(r'[^\d.-]', '', value)
            try:
                # Try int first
                if '.' not in cleaned:
                    return int(cleaned)
                else:
                    return float(cleaned)
            except (ValueError, TypeError):
                return value

        return value


class RuleOperator:
    """
    Implementation of all matching operators
    """

    @staticmethod
    def equals(value1: Any, value2: Any) -> bool:
        """Equals (=)"""
        return value1 == value2

    @staticmethod
    def not_equals(value1: Any, value2: Any) -> bool:
        """Not Equals (!=)"""
        return value1 != value2

    @staticmethod
    def greater_than(value1: Any, value2: Any) -> bool:
        """Greater Than (>)"""
        try:
            return float(value1) > float(value2)
        except (ValueError, TypeError):
            return False

    @staticmethod
    def less_than(value1: Any, value2: Any) -> bool:
        """Less Than (<)"""
        try:
            return float(value1) < float(value2)
        except (ValueError, TypeError):
            return False

    @staticmethod
    def greater_equal(value1: Any, value2: Any) -> bool:
        """Greater or Equal (>=)"""
        try:
            return float(value1) >= float(value2)
        except (ValueError, TypeError):
            return False

    @staticmethod
    def less_equal(value1: Any, value2: Any) -> bool:
        """Less or Equal (<=)"""
        try:
            return float(value1) <= float(value2)
        except (ValueError, TypeError):
            return False

    @staticmethod
    def between(value: Any, range_str: str) -> bool:
        """
        Between two values
        range_str format: "min,max"
        """
        try:
            parts = range_str.split(',')
            if len(parts) != 2:
                return False
            min_val, max_val = float(parts[0].strip()), float(parts[1].strip())
            val = float(value)
            return min_val <= val <= max_val
        except (ValueError, TypeError):
            return False

    @staticmethod
    def contains(value: Any, substring: Any) -> bool:
        """Contains substring"""
        try:
            return str(substring).lower() in str(value).lower()
        except:
            return False

    @staticmethod
    def starts_with(value: Any, prefix: Any) -> bool:
        """Starts with prefix"""
        try:
            return str(value).lower().startswith(str(prefix).lower())
        except:
            return False

    @staticmethod
    def ends_with(value: Any, suffix: Any) -> bool:
        """Ends with suffix"""
        try:
            return str(value).lower().endswith(str(suffix).lower())
        except:
            return False

    @staticmethod
    def regex(value: Any, pattern: str) -> bool:
        """Regex match"""
        try:
            return bool(re.search(pattern, str(value)))
        except:
            return False

    @staticmethod
    def is_null(value: Any, _: Any = None) -> bool:
        """Is NULL or None"""
        return value is None or value == '' or value == 'null'

    @staticmethod
    def is_not_null(value: Any, _: Any = None) -> bool:
        """Is NOT NULL"""
        return not RuleOperator.is_null(value)

    @staticmethod
    def time_diff(value1: Any, value2: Any, tolerance_minutes: int = 240) -> bool:
        """
        Time difference within tolerance
        value1, value2: datetime objects or ISO strings
        tolerance_minutes: allowed difference in minutes
        """
        try:
            # Parse datetime if string
            if isinstance(value1, str):
                value1 = datetime.fromisoformat(value1.replace('Z', '+00:00'))
            if isinstance(value2, str):
                value2 = datetime.fromisoformat(value2.replace('Z', '+00:00'))

            # Make timezone-aware if needed
            if value1 and not timezone.is_aware(value1):
                value1 = timezone.make_aware(value1)
            if value2 and not timezone.is_aware(value2):
                value2 = timezone.make_aware(value2)

            # Calculate difference
            diff = abs((value1 - value2).total_seconds() / 60)
            return diff <= tolerance_minutes

        except (ValueError, TypeError, AttributeError) as e:
            logger.error(f"time_diff error: {e}")
            return False


class IntegrationEngine:
    """
    Main integration processing engine
    Handles webhook data processing, matching, and updates
    """

    def __init__(self, integration_config):
        self.config = integration_config
        self.transformer = FieldTransformer()
        self.operator = RuleOperator()

    def process_webhook(self, payload: Dict) -> Dict:
        """
        Process incoming webhook payload
        Returns: {
            'status': str,
            'matched_records': list,
            'updated_records': list,
            'match_score': float,
            'error_message': str
        }
        """
        result = {
            'status': 'failed',
            'matched_records': [],
            'updated_records': [],
            'match_score': None,
            'error_message': ''
        }

        try:
            logger.info(f"Processing webhook with payload: {payload}")
            logger.info(f"Field mapping: {self.config.field_mapping}")

            # 1. Transform incoming data
            transformed_payload = self._transform_payload(payload)
            logger.info(f"Transformed payload: {transformed_payload}")

            # 2. Find matching records - pass both original and transformed payload
            matches = self._find_matches(payload, transformed_payload)

            # 3. Handle based on match count
            if len(matches) == 0:
                return self._handle_no_match(transformed_payload, result)
            elif len(matches) == 1:
                return self._handle_single_match(matches[0], transformed_payload, result)
            else:
                return self._handle_multiple_matches(matches, transformed_payload, result)

        except Exception as e:
            logger.error(f"Integration processing error: {e}", exc_info=True)
            result['status'] = 'failed'
            result['error_message'] = str(e)
            return result

    def _transform_payload(self, payload: Dict) -> Dict:
        """Apply field transformations to incoming payload"""
        transformed = {}

        for json_field, db_field in self.config.field_mapping.items():
            if json_field in payload:
                value = payload[json_field]

                # Apply transformations if configured
                if db_field in self.config.field_transformations:
                    transformations = self.config.field_transformations[db_field]
                    value = self.transformer.transform_value(value, transformations)

                transformed[db_field] = value

        return transformed

    def _find_matches(self, original_payload: Dict, transformed_payload: Dict) -> List[Tuple[Any, float]]:
        """
        Find matching records using rules
        Returns: List of (record, score) tuples
        """
        # Get the model - try to get it, if not found use raw SQL
        try:
            # First try with app_label.model_name format
            if '.' in self.config.target_model:
                app_label, model_name = self.config.target_model.split('.', 1)
                model = apps.get_model(app_label, model_name)
            else:
                # Try metadata app first, then try other apps
                try:
                    model = apps.get_model('metadata', self.config.target_model)
                except LookupError:
                    # Model not found in metadata, use raw SQL for dynamic tables
                    return self._find_matches_raw_sql(original_payload, transformed_payload)
        except LookupError:
            # Model doesn't exist, use raw SQL for dynamic tables
            return self._find_matches_raw_sql(original_payload, transformed_payload)

        # Get all matching rules
        matching_rules = self.config.rules.filter(rule_type='matching').order_by('order', 'group_id')

        if not matching_rules.exists():
            # No rules defined, can't match
            logger.warning(f"No matching rules defined for integration {self.config.name}")
            return []

        # Get all candidate records (we'll score them)
        # Start with all records from the target table
        candidates = model.objects.all()

        # Apply required rules as filters first (optimization)
        required_rules = matching_rules.filter(is_required=True)
        for rule in required_rules:
            q_filter = self._build_q_filter(rule, original_payload)
            if q_filter:
                candidates = candidates.filter(q_filter)

        # Score remaining candidates
        scored_matches = []
        for candidate in candidates[:1000]:  # Limit to prevent memory issues
            score = self._calculate_match_score(candidate, original_payload, matching_rules)
            if score > 0:  # Only include if any rules matched
                scored_matches.append((candidate, score))

        # Sort by score (highest first)
        scored_matches.sort(key=lambda x: x[1], reverse=True)

        return scored_matches

    def _build_q_filter(self, rule, transformed_payload: Dict) -> Optional[Q]:
        """
        Build Django Q filter for a rule (for optimization)
        Only works for simple operators
        """
        source_value = transformed_payload.get(rule.source_field)
        if source_value is None:
            return None

        target_field = rule.target_field

        # Map operators to Django query lookups
        operator_map = {
            'equals': '',
            'not_equals': '__ne',
            'greater_than': '__gt',
            'less_than': '__lt',
            'greater_equal': '__gte',
            'less_equal': '__lte',
            'contains': '__icontains',
            'starts_with': '__istartswith',
            'ends_with': '__iendswith',
            'is_null': '__isnull',
        }

        if rule.operator in operator_map:
            if rule.operator == 'is_null':
                return Q(**{f"{target_field}__isnull": True})
            elif rule.operator == 'is_not_null':
                return Q(**{f"{target_field}__isnull": False})
            else:
                lookup = f"{target_field}{operator_map[rule.operator]}"
                return Q(**{lookup: source_value})

        return None

    def _calculate_match_score(self, record, transformed_payload: Dict, rules) -> float:
        """
        Calculate match score for a record
        Score = (sum of matched_rule_weights) / (sum of all_rule_weights) * 100
        """
        total_weight = 0
        matched_weight = 0

        # Group rules by group_id and group_operator
        rule_groups = {}
        for rule in rules:
            if rule.group_id not in rule_groups:
                rule_groups[rule.group_id] = []
            rule_groups[rule.group_id].append(rule)

        # Evaluate each group
        for group_id, group_rules in rule_groups.items():
            group_operator = group_rules[0].group_operator if group_rules else 'AND'
            group_weight = sum(r.weight for r in group_rules)
            total_weight += group_weight

            if group_operator == 'AND':
                # ALL rules must match
                all_matched = True
                for rule in group_rules:
                    if not self._evaluate_rule(record, transformed_payload, rule):
                        all_matched = False
                        break
                if all_matched:
                    matched_weight += group_weight
            else:  # OR
                # ANY rule must match
                any_matched = False
                matched_rules_weight = 0
                for rule in group_rules:
                    if self._evaluate_rule(record, transformed_payload, rule):
                        any_matched = True
                        matched_rules_weight += rule.weight
                if any_matched:
                    matched_weight += matched_rules_weight

        if total_weight == 0:
            return 0

        return (matched_weight / total_weight) * 100

    def _evaluate_rule(self, record, transformed_payload: Dict, rule) -> bool:
        """Evaluate a single rule against a record"""
        try:
            # Get source value from payload
            source_value = transformed_payload.get(rule.source_field)

            # Get target value from record
            target_value = getattr(record, rule.target_field, None)

            # Apply transformations if needed
            if rule.apply_transformations and rule.target_field in self.config.field_transformations:
                transformations = self.config.field_transformations[rule.target_field]
                source_value = self.transformer.transform_value(source_value, transformations)
                target_value = self.transformer.transform_value(target_value, transformations)

            # Apply operator
            operator_func = getattr(self.operator, rule.operator, None)
            if not operator_func:
                logger.warning(f"Unknown operator: {rule.operator}")
                return False

            # Special handling for time_diff
            if rule.operator == 'time_diff':
                return operator_func(source_value, target_value, self.config.time_tolerance_minutes)

            # Special handling for between
            elif rule.operator == 'between':
                return operator_func(source_value, rule.compare_value)

            # Special handling for is_null/is_not_null
            elif rule.operator in ['is_null', 'is_not_null']:
                return operator_func(target_value)

            # Standard two-value comparison
            else:
                return operator_func(source_value, target_value)

        except Exception as e:
            logger.error(f"Rule evaluation error: {e}", exc_info=True)
            return False

    def _handle_no_match(self, transformed_payload: Dict, result: Dict) -> Dict:
        """Handle case when no matching records found"""
        if self.config.on_no_match == 'log_error':
            result['status'] = 'no_match'
            result['error_message'] = 'No matching records found'
            # Add to queue for manual review
            self._add_to_queue(
                payload=result.get('original_payload', transformed_payload),
                transformed_payload=transformed_payload,
                status='no_match',
                failure_reason='Eşleşen kayıt bulunamadı. Kurallarınızı kontrol edin veya manuel işlem yapın.',
                unmatched_rules=self._get_all_rules_summary()
            )
        elif self.config.on_no_match == 'create_new':
            # Create new record
            new_record_id = self._create_new_record(transformed_payload)
            if new_record_id:
                result['status'] = 'success'
                result['created_record_id'] = new_record_id
                result['error_message'] = ''
            else:
                result['status'] = 'failed'
                result['error_message'] = 'Failed to create new record'
        else:  # ignore
            result['status'] = 'success'

        return result

    def _add_to_queue(self, payload: Dict, transformed_payload: Dict, status: str,
                      failure_reason: str, matched_records: list = None,
                      best_match_score: float = None, unmatched_rules: list = None):
        """Add a failed/pending record to the integration queue"""
        try:
            from .models import IntegrationQueue

            IntegrationQueue.objects.create(
                integration=self.config,
                payload=payload,
                transformed_payload=transformed_payload,
                status=status,
                failure_reason=failure_reason,
                matched_records=matched_records or [],
                best_match_score=best_match_score,
                unmatched_rules=unmatched_rules or [],
                target_table=self.config.target_table,
                max_retries=3
            )
            logger.info(f"Added to queue: {self.config.name} - {status}")
        except Exception as e:
            logger.error(f"Failed to add to queue: {e}")

    def _get_all_rules_summary(self) -> list:
        """Get summary of all rules for this integration"""
        rules = self.config.rules.all()
        return [
            {
                'source_field': rule.source_field,
                'target_field': rule.target_field,
                'operator': rule.operator,
                'is_required': rule.is_required,
                'weight': rule.weight
            }
            for rule in rules
        ]

    def _handle_single_match(self, match: Tuple[Any, float], transformed_payload: Dict, result: Dict) -> Dict:
        """Handle case when single record matched"""
        record, score = match

        # Get record ID (works for both model instances and dicts)
        record_id = record.id if hasattr(record, 'id') else record.get('id')

        # Check if we should create new record instead of updating
        if self.config.on_multiple_matches == 'create_new':
            # User wants to always create new records, even on single match
            new_record_id = self._create_new_record(transformed_payload)
            if new_record_id:
                result['status'] = 'success'
                result['matched_records'] = [{'id': record_id, 'score': score}]
                result['created_record_id'] = new_record_id
                result['updated_records'] = []
            else:
                result['status'] = 'error'
                result['error_message'] = 'Failed to create new record'
            return result

        # Default behavior: Update the record
        updated = self._update_record(record, transformed_payload)

        result['status'] = 'success'
        result['matched_records'] = [{'id': record_id, 'score': score}]
        result['updated_records'] = [record_id] if updated else []
        result['match_score'] = score

        return result

    def _handle_multiple_matches(self, matches: List[Tuple[Any, float]], transformed_payload: Dict, result: Dict) -> Dict:
        """Handle case when multiple records matched"""
        # Helper to get record ID
        def get_id(record):
            return record.id if hasattr(record, 'id') else record.get('id')

        if self.config.on_multiple_matches == 'update_best':
            # Update only the best match (highest score)
            best_match, best_score = matches[0]
            updated = self._update_record(best_match, transformed_payload)

            result['status'] = 'success'
            result['matched_records'] = [{'id': get_id(m[0]), 'score': m[1]} for m in matches]
            result['updated_records'] = [get_id(best_match)] if updated else []
            result['match_score'] = best_score

        elif self.config.on_multiple_matches == 'update_all':
            # Update all matches
            updated_ids = []
            for record, score in matches:
                if self._update_record(record, transformed_payload):
                    updated_ids.append(get_id(record))

            result['status'] = 'success'
            result['matched_records'] = [{'id': get_id(m[0]), 'score': m[1]} for m in matches]
            result['updated_records'] = updated_ids
            result['match_score'] = matches[0][1]  # Best score

        elif self.config.on_multiple_matches == 'create_new':
            # Ignore matches and create a new record
            new_record_id = self._create_new_record(transformed_payload)
            if new_record_id:
                result['status'] = 'success'
                result['matched_records'] = [{'id': get_id(m[0]), 'score': m[1]} for m in matches]
                result['created_record_id'] = new_record_id
                result['updated_records'] = []
            else:
                result['status'] = 'error'
                result['error_message'] = 'Failed to create new record'

        else:  # log_error
            result['status'] = 'multiple_matches'
            result['matched_records'] = [{'id': get_id(m[0]), 'score': m[1]} for m in matches]
            result['error_message'] = f'Found {len(matches)} matching records'
            # Add to queue for manual review
            self._add_to_queue(
                payload=result.get('original_payload', transformed_payload),
                transformed_payload=transformed_payload,
                status='multiple_matches',
                failure_reason=f'{len(matches)} kayıt eşleşti. Manuel olarak hangisinin güncelleneceğini seçin.',
                matched_records=[{'id': get_id(m[0]), 'score': m[1]} for m in matches],
                best_match_score=matches[0][1] if matches else None
            )

        return result

    def _update_record(self, record, transformed_payload: Dict) -> bool:
        """
        Update record with values from payload
        Returns True if record was updated
        Supports both Django model instances and dictionaries (from raw SQL)
        """
        try:
            # Check if record is a dict (from raw SQL) or model instance
            if isinstance(record, dict):
                return self._update_record_raw_sql(record, transformed_payload)

            # Model instance update
            updated = False

            # Update fields based on field_mapping
            for db_field, value in transformed_payload.items():
                if hasattr(record, db_field):
                    current_value = getattr(record, db_field, None)

                    # Only update if value is different and not None
                    if value is not None and current_value != value:
                        setattr(record, db_field, value)
                        updated = True

            if updated:
                record.save()
                # Evaluate calculation columns after model save
                self._evaluate_calculations_after_update(record.id)

            return updated

        except Exception as e:
            logger.error(f"Record update error: {e}", exc_info=True)
            return False

    def _update_record_raw_sql(self, record_dict: Dict, transformed_payload: Dict) -> bool:
        """
        Update record using raw SQL for dynamic tables
        """
        from django.db import connections

        try:
            # Build UPDATE query
            set_clauses = []
            params = []

            for db_field, value in transformed_payload.items():
                current_value = record_dict.get(db_field)

                # Only update if value is different and not None
                if value is not None and current_value != value:
                    set_clauses.append(f"{db_field} = %s")
                    params.append(value)

            if not set_clauses:
                return False  # Nothing to update

            # Add WHERE clause for ID
            record_id = record_dict.get('id')
            if not record_id:
                logger.error("Cannot update record without ID")
                return False

            params.append(record_id)

            # Execute UPDATE
            with connections['default'].cursor() as cursor:
                query = f"UPDATE {self.config.target_table} SET {', '.join(set_clauses)} WHERE id = %s"
                cursor.execute(query, params)
                update_success = cursor.rowcount > 0

            # After update, evaluate calculation columns
            if update_success:
                self._evaluate_calculations_after_update(record_id)

            return update_success

        except Exception as e:
            logger.error(f"Raw SQL update error: {e}", exc_info=True)
            return False

    def _evaluate_calculations_after_update(self, record_id):
        """
        Evaluate calculation columns after a record is updated.
        This ensures net_agirlik etc. are calculated when source values change.
        """
        from django.db import connections
        from .models import TableMetadata, ColumnMetadata

        try:
            # Get table metadata
            target_table = self.config.target_table
            table_meta = TableMetadata.objects.filter(table_name=target_table).first()

            if not table_meta:
                return

            # Find calculation columns for this table and its parent
            tables_to_check = [table_meta]
            if table_meta.is_child and table_meta.parent_table:
                tables_to_check.append(table_meta.parent_table)

            calc_columns = ColumnMetadata.objects.filter(
                table__in=tables_to_check,
                is_calculation_column=True,
                calculation_formula__isnull=False
            )

            if not calc_columns.exists():
                return

            logger.info(f"🔢 WEBHOOK CALC: Found {calc_columns.count()} calculation columns for {target_table}")

            # Fetch current record data
            with connections['default'].cursor() as cursor:
                cursor.execute(f"SELECT * FROM {target_table} WHERE id = %s", [record_id])
                row = cursor.fetchone()
                if not row:
                    return
                columns = [desc[0] for desc in cursor.description]
                record_data = dict(zip(columns, row))

            logger.info(f"🔢 WEBHOOK CALC: Record data: {record_data}")

            # Evaluate each calculation column
            updates = {}
            for calc_col in calc_columns:
                formula = calc_col.calculation_formula
                if not formula:
                    continue

                result = None
                current_op = None
                has_null = False

                for item in formula:
                    col_name = item.get('column')
                    val = record_data.get(col_name)

                    if val is None or val == '':
                        has_null = True
                        break

                    try:
                        val = float(val)
                    except (ValueError, TypeError):
                        has_null = True
                        break

                    if result is None:
                        result = val
                    else:
                        if current_op == '+':
                            result += val
                        elif current_op == '-':
                            result -= val
                        elif current_op == '*':
                            result *= val
                        elif current_op == '/':
                            if val != 0:
                                result /= val
                            else:
                                has_null = True
                                break

                    current_op = item.get('operator')

                if has_null:
                    updates[calc_col.column_name] = None
                else:
                    updates[calc_col.column_name] = round(result, 2) if result is not None else None

                logger.info(f"🔢 WEBHOOK CALC: {calc_col.column_name} = {updates[calc_col.column_name]}")

            # Update calculation columns if any
            if updates:
                set_clauses = [f"{col} = %s" for col in updates.keys()]
                params = list(updates.values()) + [record_id]

                with connections['default'].cursor() as cursor:
                    query = f"UPDATE {target_table} SET {', '.join(set_clauses)} WHERE id = %s"
                    cursor.execute(query, params)
                    logger.info(f"🔢 WEBHOOK CALC: Updated {cursor.rowcount} row(s)")

        except Exception as e:
            logger.error(f"Error evaluating calculations after update: {e}", exc_info=True)

    def _find_matches_raw_sql(self, original_payload: Dict, transformed_payload: Dict) -> List[Tuple[Dict, float]]:
        """
        Find matching records using raw SQL for dynamic tables
        Returns: List of (record_dict, score) tuples
        """
        from django.db import connections

        # Get all matching rules
        matching_rules = self.config.rules.filter(rule_type='matching').order_by('order', 'group_id')

        if not matching_rules.exists():
            logger.warning(f"No matching rules defined for integration {self.config.name}")
            return []

        logger.info(f"Found {matching_rules.count()} matching rules")

        # Build WHERE clause from required rules
        where_clauses = []
        params = []

        for rule in matching_rules.filter(is_required=True):
            # Use original payload for matching (contains JSON field names)
            source_value = original_payload.get(rule.source_field)
            logger.info(f"Rule: {rule.source_field} -> {rule.target_field}, operator: {rule.operator}, source_value: {source_value}")

            if source_value is None:
                logger.warning(f"Source field '{rule.source_field}' not found in payload")
                continue

            # Apply transformations if needed
            if rule.apply_transformations and rule.target_field in self.config.field_transformations:
                transformations = self.config.field_transformations[rule.target_field]
                source_value = self.transformer.transform_value(source_value, transformations)
                logger.info(f"Applied transformations, new value: {source_value}")

            # Build WHERE clause based on operator
            if rule.operator == 'equals':
                where_clauses.append(f"{rule.target_field} = %s")
                params.append(source_value)
            elif rule.operator == 'contains':
                where_clauses.append(f"{rule.target_field} LIKE %s")
                params.append(f"%{source_value}%")
            # Add more operators as needed

        logger.info(f"Built WHERE clauses: {where_clauses}")
        logger.info(f"Query params: {params}")

        # Build and execute query
        with connections['default'].cursor() as cursor:
            base_query = f"SELECT * FROM {self.config.target_table}"

            if where_clauses:
                query = f"{base_query} WHERE {' AND '.join(where_clauses)} LIMIT 1000"
                logger.info(f"Executing query: {query}")
                cursor.execute(query, params)
            else:
                query = f"{base_query} LIMIT 1000"
                logger.warning("No WHERE clauses built, fetching all records")
                cursor.execute(query)

            columns = [col[0] for col in cursor.description]
            candidates = [dict(zip(columns, row)) for row in cursor.fetchall()]
            logger.info(f"Found {len(candidates)} candidate records")

        # Score candidates
        scored_matches = []
        for candidate in candidates:
            score = self._calculate_match_score_dict(candidate, original_payload, matching_rules)
            if score > 0:
                scored_matches.append((candidate, score))

        logger.info(f"Scored {len(scored_matches)} matches")

        # Sort by score
        scored_matches.sort(key=lambda x: x[1], reverse=True)

        return scored_matches

    def _calculate_match_score_dict(self, record_dict: Dict, original_payload: Dict, rules) -> float:
        """
        Calculate match score for a dictionary record (from raw SQL)
        """
        total_weight = 0
        matched_weight = 0

        for rule in rules:
            total_weight += rule.weight

            if self._evaluate_rule_dict(rule, record_dict, original_payload):
                matched_weight += rule.weight

        if total_weight == 0:
            return 0

        return (matched_weight / total_weight) * 100

    def _evaluate_rule_dict(self, rule, record_dict: Dict, original_payload: Dict) -> bool:
        """Evaluate a rule against a dictionary record"""
        try:
            # Use original payload (contains JSON field names)
            source_value = original_payload.get(rule.source_field)
            target_value = record_dict.get(rule.target_field)

            if source_value is None:
                return False

            # Apply transformations if needed
            if rule.apply_transformations:
                if rule.target_field in self.config.field_transformations:
                    transformations = self.config.field_transformations[rule.target_field]
                    source_value = self.transformer.transform_value(source_value, transformations)
                    target_value = self.transformer.transform_value(target_value, transformations)

            # Apply operator
            operator_func = getattr(self.operator, rule.operator, None)
            if not operator_func:
                return False

            if rule.operator == 'time_diff':
                return operator_func(source_value, target_value, self.config.time_tolerance_minutes)
            elif rule.operator == 'between':
                return operator_func(source_value, rule.compare_value)
            elif rule.operator in ['is_null', 'is_not_null']:
                return operator_func(target_value)
            else:
                return operator_func(source_value, target_value)

        except Exception as e:
            logger.error(f"Rule evaluation error (dict): {e}", exc_info=True)
            return False

    def _create_new_record(self, transformed_payload: Dict) -> Optional[int]:
        """
        Create a new record in the target table with values from transformed payload
        Returns: new record ID if successful, None otherwise
        """
        from django.db import connections

        try:
            logger.info(f"Creating new record with payload: {transformed_payload}")

            # First try to use Django model
            try:
                if '.' in self.config.target_model:
                    app_label, model_name = self.config.target_model.split('.', 1)
                    model = apps.get_model(app_label, model_name)
                else:
                    try:
                        model = apps.get_model('metadata', self.config.target_model)
                    except LookupError:
                        # Model not found, use raw SQL
                        return self._create_new_record_raw_sql(transformed_payload)

                # Create using Django ORM
                new_record = model.objects.create(**transformed_payload)
                logger.info(f"Created new record with ID: {new_record.id}")
                return new_record.id

            except LookupError:
                # Model doesn't exist, use raw SQL
                return self._create_new_record_raw_sql(transformed_payload)

        except Exception as e:
            logger.error(f"Error creating new record: {e}", exc_info=True)
            return None

    def _create_new_record_raw_sql(self, transformed_payload: Dict) -> Optional[int]:
        """
        Create a new record using raw SQL for dynamic tables
        Returns: new record ID if successful, None otherwise
        """
        from django.db import connections

        try:
            if not transformed_payload:
                logger.warning("Empty payload, cannot create record")
                return None

            # Build INSERT query
            columns = list(transformed_payload.keys())
            values = list(transformed_payload.values())
            placeholders = ', '.join(['%s'] * len(values))
            columns_str = ', '.join(columns)

            # Use RETURNING id for PostgreSQL compatibility
            query = f"INSERT INTO {self.config.target_table} ({columns_str}) VALUES ({placeholders}) RETURNING id"

            logger.info(f"Executing INSERT query: {query}")
            logger.info(f"With values: {values}")

            # Use dynamic_tables connection for dynamic tables
            db_alias = 'dynamic_tables' if 'dynamic_tables' in connections else 'default'
            
            with connections[db_alias].cursor() as cursor:
                cursor.execute(query, values)
                
                # Get the returned ID from RETURNING clause (PostgreSQL)
                result = cursor.fetchone()
                new_id = result[0] if result else None

                logger.info(f"Successfully created new record with ID: {new_id}")
                return new_id

        except Exception as e:
            logger.error(f"Raw SQL INSERT error: {e}", exc_info=True)
            return None
