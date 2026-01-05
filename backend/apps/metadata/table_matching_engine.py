"""
Table-to-Table Matching Engine
Handles automatic matching of records between source and target tables
"""
import logging
import time
from typing import Any, Dict, List, Tuple, Optional
from django.db import connections, transaction
from django.utils import timezone

# Reuse existing components from integration_engine
from .integration_engine import FieldTransformer, RuleOperator

logger = logging.getLogger(__name__)


class TableMatchingEngine:
    """
    Main engine for table-to-table record matching

    Workflow:
    1. Target table has a new record (or existing unmatched record)
    2. For each source table in config:
       - Apply matching rules
       - Calculate match score
       - Find best match
    3. If score >= threshold:
       - Write source_table_id to target table
       - Log the match
    4. If no match:
       - Leave source_table_id as NULL (queue)
       - Log for retry
    """

    def __init__(self, config):
        """
        Initialize matching engine with configuration

        Args:
            config: TableMatchingConfig instance
        """
        self.config = config
        self.transformer = FieldTransformer()
        self.operator = RuleOperator()

    def match_target_record(self, target_record_id: int, triggered_by: str = 'manual') -> Dict:
        """
        Match a single target record against all source tables

        Args:
            target_record_id: ID of the record in target table
            triggered_by: What triggered this match ('new_record', 'periodic', 'manual', 'page_refresh')

        Returns:
            {
                'status': str,
                'matches': {source_table_name: {record_id, score}},
                'logs': [log_ids],
                'errors': []
            }
        """
        start_time = time.time()
        result = {
            'status': 'success',
            'matches': {},
            'logs': [],
            'errors': []
        }

        try:
            logger.info(f"🎯 Matching target record {target_record_id} in {self.config.target_table.table_name}")

            # Get target record data
            target_data = self._get_target_record_data(target_record_id)
            if not target_data:
                result['status'] = 'failed'
                result['errors'].append(f"Target record {target_record_id} not found")
                return result

            # Match against each source table
            for source_table in self.config.source_tables.all():
                try:
                    match_result = self._match_against_source_table(
                        source_table=source_table,
                        target_record_id=target_record_id,
                        target_data=target_data,
                        triggered_by=triggered_by
                    )

                    result['matches'][source_table.table_name] = match_result
                    result['logs'].append(match_result.get('log_id'))

                except Exception as e:
                    logger.error(f"❌ Error matching against {source_table.table_name}: {e}")
                    result['errors'].append(f"{source_table.table_name}: {str(e)}")

            # Update config statistics
            self._update_statistics(result)

            # Calculate total time
            processing_time = int((time.time() - start_time) * 1000)
            logger.info(f"✅ Matching completed in {processing_time}ms")

            return result

        except Exception as e:
            logger.error(f"❌ Match target record failed: {e}", exc_info=True)
            result['status'] = 'failed'
            result['errors'].append(str(e))
            return result

    def match_pending_records(self, limit: int = 100) -> Dict:
        """
        Match all pending (NULL) records in target table

        Args:
            limit: Maximum number of records to process

        Returns:
            {
                'total_processed': int,
                'successful': int,
                'failed': int,
                'errors': []
            }
        """
        logger.info(f"🔄 Matching pending records for config: {self.config.name}")

        result = {
            'total_processed': 0,
            'successful': 0,
            'failed': 0,
            'errors': []
        }

        try:
            # Find records with NULL source_table_id columns
            pending_records = self._find_pending_records(limit)

            logger.info(f"📋 Found {len(pending_records)} pending records")

            for record_id in pending_records:
                try:
                    match_result = self.match_target_record(record_id, triggered_by='periodic')
                    result['total_processed'] += 1

                    if match_result['status'] == 'success':
                        result['successful'] += 1
                    else:
                        result['failed'] += 1

                except Exception as e:
                    logger.error(f"❌ Error matching record {record_id}: {e}")
                    result['failed'] += 1
                    result['errors'].append(f"Record {record_id}: {str(e)}")

            return result

        except Exception as e:
            logger.error(f"❌ Match pending records failed: {e}", exc_info=True)
            result['errors'].append(str(e))
            return result

    def _get_target_record_data(self, target_record_id: int) -> Optional[Dict]:
        """Fetch target record data from database"""
        try:
            target_table_name = self.config.target_table.table_name
            db_alias = self.config.target_table.database_alias

            with connections[db_alias].cursor() as cursor:
                cursor.execute(f"SELECT * FROM {target_table_name} WHERE id = %s", [target_record_id])
                columns = [col[0] for col in cursor.description]
                row = cursor.fetchone()

                if not row:
                    return None

                return dict(zip(columns, row))

        except Exception as e:
            logger.error(f"Error fetching target record: {e}")
            return None

    def _match_against_source_table(
        self,
        source_table,
        target_record_id: int,
        target_data: Dict,
        triggered_by: str
    ) -> Dict:
        """
        Match target record against a specific source table

        Returns:
            {
                'status': str,
                'record_id': int or None,
                'score': float or None,
                'log_id': int
            }
        """
        from .models import TableMatchingLog

        start_time = time.time()

        # Get matching rules for this source table
        rules = self.config.rules.filter(
            source_table=source_table,
            is_active=True
        ).order_by('order', 'group_id')

        if not rules.exists():
            logger.warning(f"⚠️ No rules defined for {source_table.table_name}")
            return {
                'status': 'no_rules',
                'record_id': None,
                'score': None,
                'log_id': None
            }

        # Find all candidate matches
        candidates = self._find_candidate_matches(source_table, target_data, rules)

        logger.info(f"🔍 Found {len(candidates)} candidates in {source_table.table_name}")

        # Determine best match
        match_result = self._determine_best_match(candidates, source_table, target_data, rules)

        # Write to target table if matched
        if match_result['status'] == 'matched' and match_result['record_id']:
            self._write_match_to_target(source_table, target_record_id, match_result['record_id'])

        # Log the match attempt
        processing_time = int((time.time() - start_time) * 1000)
        log = TableMatchingLog.objects.create(
            config=self.config,
            source_table=source_table,
            target_record_id=target_record_id,
            source_record_id=match_result.get('record_id'),
            status=match_result['status'],
            match_score=match_result.get('score'),
            all_candidates=match_result.get('all_candidates', []),
            rule_evaluations=match_result.get('rule_evaluations', {}),
            error_message=match_result.get('error_message', ''),
            processing_time_ms=processing_time,
            triggered_by=triggered_by
        )

        match_result['log_id'] = log.id
        return match_result

    def _find_candidate_matches(self, source_table, target_data: Dict, rules) -> List[Tuple[int, Dict]]:
        """
        Find all candidate records in source table that could potentially match

        Returns:
            List of (record_id, record_data) tuples
        """
        try:
            source_table_name = source_table.table_name
            db_alias = source_table.database_alias

            # Build WHERE clause from required rules (optimization)
            where_clauses = []
            params = []

            for rule in rules.filter(is_required=True):
                target_value = target_data.get(rule.target_field)
                if target_value is None:
                    continue

                # Apply transformations if needed
                if rule.apply_transformations and rule.transformations:
                    target_value = self.transformer.transform_value(target_value, rule.transformations)

                # Build WHERE clause based on operator
                if rule.operator == 'equals':
                    where_clauses.append(f"{rule.source_field} = %s")
                    params.append(target_value)
                elif rule.operator == 'contains':
                    where_clauses.append(f"{rule.source_field} LIKE %s")
                    params.append(f"%{target_value}%")
                # Add more operators as needed

            # Execute query
            with connections[db_alias].cursor() as cursor:
                base_query = f"SELECT * FROM {source_table_name}"

                if where_clauses:
                    query = f"{base_query} WHERE {' AND '.join(where_clauses)} LIMIT 1000"
                    cursor.execute(query, params)
                else:
                    # No required rules, get all records (limited)
                    query = f"{base_query} LIMIT 1000"
                    cursor.execute(query)

                columns = [col[0] for col in cursor.description]
                rows = cursor.fetchall()

                candidates = []
                for row in rows:
                    record_data = dict(zip(columns, row))
                    record_id = record_data.get('id')
                    if record_id:
                        candidates.append((record_id, record_data))

                return candidates

        except Exception as e:
            logger.error(f"Error finding candidates: {e}")
            return []

    def _determine_best_match(
        self,
        candidates: List[Tuple[int, Dict]],
        source_table,
        target_data: Dict,
        rules
    ) -> Dict:
        """
        Evaluate all candidates and determine the best match

        Returns:
            {
                'status': str,
                'record_id': int or None,
                'score': float or None,
                'all_candidates': list,
                'rule_evaluations': dict
            }
        """
        if not candidates:
            return {
                'status': 'no_match',
                'record_id': None,
                'score': None,
                'all_candidates': [],
                'rule_evaluations': {}
            }

        # Score each candidate
        scored_candidates = []
        for record_id, record_data in candidates:
            score, evaluations = self._calculate_match_score(record_data, target_data, rules)
            if score > 0:
                scored_candidates.append({
                    'id': record_id,
                    'score': score,
                    'evaluations': evaluations
                })

        if not scored_candidates:
            return {
                'status': 'no_match',
                'record_id': None,
                'score': None,
                'all_candidates': [],
                'rule_evaluations': {}
            }

        # Sort by score (highest first)
        scored_candidates.sort(key=lambda x: x['score'], reverse=True)

        best_match = scored_candidates[0]
        best_score = best_match['score']

        # Check if score meets threshold
        if best_score < self.config.min_score_threshold:
            return {
                'status': 'below_threshold',
                'record_id': None,
                'score': best_score,
                'all_candidates': scored_candidates[:10],  # Top 10
                'rule_evaluations': best_match['evaluations']
            }

        # Check for multiple matches above threshold
        matches_above_threshold = [c for c in scored_candidates if c['score'] >= self.config.min_score_threshold]

        if len(matches_above_threshold) > 1:
            if self.config.on_multiple_matches == 'best_match':
                return {
                    'status': 'matched',
                    'record_id': best_match['id'],
                    'score': best_score,
                    'all_candidates': scored_candidates[:10],
                    'rule_evaluations': best_match['evaluations']
                }
            elif self.config.on_multiple_matches == 'manual':
                return {
                    'status': 'manual_review',
                    'record_id': None,
                    'score': best_score,
                    'all_candidates': scored_candidates[:10],
                    'rule_evaluations': best_match['evaluations']
                }
            else:  # skip
                return {
                    'status': 'multiple_matches',
                    'record_id': None,
                    'score': best_score,
                    'all_candidates': scored_candidates[:10],
                    'rule_evaluations': best_match['evaluations']
                }

        # Single match above threshold
        return {
            'status': 'matched',
            'record_id': best_match['id'],
            'score': best_score,
            'all_candidates': scored_candidates[:10],
            'rule_evaluations': best_match['evaluations']
        }

    def _calculate_match_score(self, source_data: Dict, target_data: Dict, rules) -> Tuple[float, Dict]:
        """
        Calculate match score for a source record

        Returns:
            (score, evaluations_dict)
        """
        total_weight = 0
        matched_weight = 0
        evaluations = {}

        # Group rules by group_id
        rule_groups = {}
        for rule in rules:
            if rule.group_id not in rule_groups:
                rule_groups[rule.group_id] = []
            rule_groups[rule.group_id].append(rule)

        # Evaluate each group
        for group_id, group_rules in rule_groups.items():
            group_operator = group_rules[0].group_operator
            group_weight = sum(r.weight for r in group_rules)
            total_weight += group_weight

            group_evaluations = []

            if group_operator == 'AND':
                # ALL rules must match
                all_matched = True
                for rule in group_rules:
                    matched, eval_detail = self._evaluate_rule(source_data, target_data, rule)
                    group_evaluations.append(eval_detail)
                    if not matched:
                        all_matched = False
                        break

                if all_matched:
                    matched_weight += group_weight

            else:  # OR
                # ANY rule must match
                any_matched = False
                matched_rules_weight = 0
                for rule in group_rules:
                    matched, eval_detail = self._evaluate_rule(source_data, target_data, rule)
                    group_evaluations.append(eval_detail)
                    if matched:
                        any_matched = True
                        matched_rules_weight += rule.weight

                if any_matched:
                    matched_weight += matched_rules_weight

            evaluations[f"group_{group_id}"] = group_evaluations

        if total_weight == 0:
            return 0, evaluations

        score = (matched_weight / total_weight) * 100
        return round(score, 2), evaluations

    def _evaluate_rule(self, source_data: Dict, target_data: Dict, rule) -> Tuple[bool, Dict]:
        """
        Evaluate a single matching rule

        Returns:
            (matched: bool, evaluation_detail: dict)
        """
        try:
            source_value = source_data.get(rule.source_field)
            target_value = target_data.get(rule.target_field)

            # Apply transformations if needed
            if rule.apply_transformations and rule.transformations:
                source_value = self.transformer.transform_value(source_value, rule.transformations)
                target_value = self.transformer.transform_value(target_value, rule.transformations)

            # Get operator function
            operator_func = getattr(self.operator, rule.operator, None)
            if not operator_func:
                return False, {
                    'rule': str(rule),
                    'matched': False,
                    'error': f'Unknown operator: {rule.operator}'
                }

            # Evaluate
            if rule.operator == 'time_diff':
                matched = operator_func(source_value, target_value, self.config.min_score_threshold)
            elif rule.operator == 'between':
                matched = operator_func(source_value, rule.compare_value)
            elif rule.operator in ['is_null', 'is_not_null']:
                matched = operator_func(source_value)
            else:
                matched = operator_func(source_value, target_value)

            return matched, {
                'rule': f"{rule.source_field} {rule.operator} {rule.target_field}",
                'source_value': str(source_value)[:100],
                'target_value': str(target_value)[:100],
                'matched': matched,
                'weight': rule.weight
            }

        except Exception as e:
            logger.error(f"Rule evaluation error: {e}")
            return False, {
                'rule': str(rule),
                'matched': False,
                'error': str(e)
            }

    def _write_match_to_target(self, source_table, target_record_id: int, source_record_id: int):
        """
        Write the matched source_record_id to target table's {source_table}_id column
        """
        try:
            target_table_name = self.config.target_table.table_name
            db_alias = self.config.target_table.database_alias

            # Column name: {source_table_name}_id
            column_name = f"{source_table.table_name}_id"

            with connections[db_alias].cursor() as cursor:
                # Check if column exists, if not create it (will be handled by signals)
                cursor.execute(
                    f"UPDATE {target_table_name} SET {column_name} = %s WHERE id = %s",
                    [source_record_id, target_record_id]
                )

            logger.info(f"✅ Written {column_name} = {source_record_id} to target record {target_record_id}")

        except Exception as e:
            logger.error(f"❌ Error writing match to target: {e}")
            raise

    def _find_pending_records(self, limit: int) -> List[int]:
        """
        Find records in target table where source_table_id columns are NULL

        Returns:
            List of target record IDs
        """
        try:
            target_table_name = self.config.target_table.table_name
            db_alias = self.config.target_table.database_alias

            # Build WHERE clause checking NULL for all source table columns
            null_conditions = []
            for source_table in self.config.source_tables.all():
                column_name = f"{source_table.table_name}_id"
                null_conditions.append(f"{column_name} IS NULL")

            if not null_conditions:
                return []

            where_clause = " OR ".join(null_conditions)

            with connections[db_alias].cursor() as cursor:
                query = f"SELECT id FROM {target_table_name} WHERE {where_clause} LIMIT %s"
                cursor.execute(query, [limit])

                return [row[0] for row in cursor.fetchall()]

        except Exception as e:
            logger.error(f"Error finding pending records: {e}")
            return []

    def _update_statistics(self, result: Dict):
        """Update config statistics based on match result"""
        try:
            successful = sum(1 for m in result['matches'].values() if m.get('status') == 'matched')
            failed = len(result['matches']) - successful

            self.config.total_attempts += len(result['matches'])
            self.config.successful_matches += successful
            self.config.failed_matches += failed
            self.config.last_execution = timezone.now()
            self.config.save(update_fields=['total_attempts', 'successful_matches', 'failed_matches', 'last_execution'])

        except Exception as e:
            logger.error(f"Error updating statistics: {e}")
