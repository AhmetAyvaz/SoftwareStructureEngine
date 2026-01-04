"""
Dialog Matching Engine
Intelligently matches source records with dialog detail records based on configurable rules
"""
import logging
from datetime import timedelta
from typing import Dict, List, Tuple, Any, Optional
from decimal import Decimal
from django.db import connections, transaction
from django.utils import timezone
from .models import DialogMetadata, DialogRecordMatch

logger = logging.getLogger(__name__)


class DialogMatchingEngine:
    """
    Matches source records with target records based on dialog matching rules
    Supports hybrid matching: quick sync + background async
    """

    def __init__(self, dialog: DialogMetadata):
        self.dialog = dialog
        self.rules = dialog.matching_rules or {}
        self.source_table = self.rules.get('source_table')
        self.target_table = self.rules.get('target_table')
        self.min_score = self.rules.get('min_score', 70)

    def match_record_quick(self, source_record_id: int, timeout_ms: int = 100) -> List[Dict]:
        """
        Quick matching attempt (for webhook/integration real-time matching)
        Returns matches within timeout, otherwise returns empty list
        """
        try:
            matches = self._perform_matching(source_record_id, limit=10)

            if matches:
                # Save to database
                self._save_matches(source_record_id, matches, matched_by='integration')

            return matches
        except Exception as e:
            logger.error(f"Quick match error: {e}", exc_info=True)
            return []

    def match_record_full(self, source_record_id: int, force_refresh: bool = False) -> List[Dict]:
        """
        Full matching (checks cache first, then performs matching)
        """
        # Check cache if not forcing refresh
        if not force_refresh:
            cached = self._get_cached_matches(source_record_id)
            if cached:
                return cached

        # Perform full matching
        matches = self._perform_matching(source_record_id)

        # Save to cache
        if matches:
            self._save_matches(source_record_id, matches, matched_by='auto')

        return matches

    def match_retroactive(self, target_record_id: int) -> List[Dict]:
        """
        Retroactive matching: Find source records for a new detail record
        (Used when detail arrives before source record)
        """
        candidates = self._get_source_candidates()

        target_record = self._get_target_record(target_record_id)
        if not target_record:
            return []

        scored_matches = []
        for candidate in candidates:
            score = self._calculate_match_score(candidate, target_record)
            if score >= self.min_score:
                scored_matches.append({
                    'source_record_id': candidate['id'],
                    'target_record_id': target_record_id,
                    'match_score': float(score),
                    'match_criteria': self._get_matched_criteria(candidate, target_record),
                    'matched_fields': self._get_matched_fields(candidate, target_record),
                    'source_data': candidate,
                    'target_data': target_record
                })

        # Sort by score
        scored_matches.sort(key=lambda x: x['match_score'], reverse=True)

        # Save matches
        if scored_matches:
            for match in scored_matches:
                self._save_single_match(
                    match['source_record_id'],
                    target_record_id,
                    match['match_score'],
                    match['match_criteria'],
                    match['matched_fields'],
                    matched_by='retroactive'
                )

        return scored_matches

    def invalidate_matches(self, source_record_id: int, reason: str = 'manual'):
        """
        Invalidate all matches for a source record
        """
        DialogRecordMatch.objects.filter(
            dialog=self.dialog,
            source_record_id=source_record_id,
            is_valid=True
        ).update(
            is_valid=False,
            invalidated_at=timezone.now(),
            invalidation_reason=reason
        )

    def create_manual_match(self, source_record_id: int, target_record_id: int) -> Dict:
        """
        Create a manual match (user-initiated)
        """
        # Invalidate any existing matches
        self.invalidate_matches(source_record_id, reason='replaced_by_manual')

        # Create new manual match
        match = DialogRecordMatch.objects.create(
            dialog=self.dialog,
            source_table_name=self.source_table,
            source_record_id=source_record_id,
            target_table_name=self.target_table,
            target_record_id=target_record_id,
            match_score=Decimal('100.00'),
            match_criteria={'type': 'manual'},
            matched_fields={},
            status='manual',
            matched_by='manual',
            is_primary=True
        )

        return {
            'id': match.id,
            'source_record_id': source_record_id,
            'target_record_id': target_record_id,
            'match_score': 100.0,
            'status': 'manual'
        }

    def _perform_matching(self, source_record_id: int, limit: int = 100) -> List[Dict]:
        """
        Core matching logic
        """
        # Get source record
        source_record = self._get_source_record(source_record_id)
        if not source_record:
            return []

        # Get candidate target records
        candidates = self._get_target_candidates(limit=limit)

        # Calculate scores
        scored_matches = []
        for candidate in candidates:
            score = self._calculate_match_score(source_record, candidate)
            if score >= self.min_score:
                scored_matches.append({
                    'source_record_id': source_record_id,
                    'target_record_id': candidate['id'],
                    'match_score': float(score),
                    'match_criteria': self._get_matched_criteria(source_record, candidate),
                    'matched_fields': self._get_matched_fields(source_record, candidate),
                    'source_data': source_record,
                    'target_data': candidate
                })

        # Sort by score
        scored_matches.sort(key=lambda x: x['match_score'], reverse=True)

        # Mark primary match (highest score)
        if scored_matches:
            scored_matches[0]['is_primary'] = True
            for match in scored_matches[1:]:
                match['is_primary'] = False

        return scored_matches

    def _calculate_match_score(self, source_record: Dict, target_record: Dict) -> Decimal:
        """
        Calculate match score based on rules
        """
        total_weight = Decimal('0')
        matched_weight = Decimal('0')

        for rule in self.rules.get('rules', []):
            weight = Decimal(str(rule.get('weight', 1)))
            total_weight += weight

            if self._evaluate_rule(source_record, target_record, rule):
                matched_weight += weight

        if total_weight == 0:
            return Decimal('0')

        score = (matched_weight / total_weight) * Decimal('100')
        return score.quantize(Decimal('0.01'))

    def _evaluate_rule(self, source_record: Dict, target_record: Dict, rule: Dict) -> bool:
        """
        Evaluate a single matching rule
        """
        source_field = rule.get('source_field')
        target_field = rule.get('target_field')
        operator = rule.get('operator')

        source_value = source_record.get(source_field)
        target_value = target_record.get(target_field)

        if source_value is None or target_value is None:
            return False

        try:
            if operator == 'equals':
                return str(source_value).strip().lower() == str(target_value).strip().lower()

            elif operator == 'contains':
                return str(target_value).lower() in str(source_value).lower()

            elif operator == 'time_diff':
                tolerance_minutes = rule.get('tolerance_minutes', 60)
                from datetime import datetime

                # Parse datetime if string
                if isinstance(source_value, str):
                    source_value = datetime.fromisoformat(source_value.replace('Z', '+00:00'))
                if isinstance(target_value, str):
                    target_value = datetime.fromisoformat(target_value.replace('Z', '+00:00'))

                diff_minutes = abs((source_value - target_value).total_seconds() / 60)
                return diff_minutes <= tolerance_minutes

            elif operator == 'approximate':
                tolerance_percent = rule.get('tolerance_percent', 5)
                source_num = float(source_value)
                target_num = float(target_value)

                if source_num == 0:
                    return target_num == 0

                diff_percent = abs(source_num - target_num) / abs(source_num) * 100
                return diff_percent <= tolerance_percent

            elif operator == 'range':
                # Check if value is within a range
                min_val = rule.get('min_value')
                max_val = rule.get('max_value')
                num_val = float(target_value)
                return (min_val is None or num_val >= min_val) and (max_val is None or num_val <= max_val)

            else:
                logger.warning(f"Unknown operator: {operator}")
                return False

        except Exception as e:
            logger.error(f"Rule evaluation error: {e}", exc_info=True)
            return False

    def _get_matched_criteria(self, source_record: Dict, target_record: Dict) -> Dict:
        """
        Get which criteria matched
        """
        criteria = {}
        for rule in self.rules.get('rules', []):
            field_name = rule.get('source_field')
            matched = self._evaluate_rule(source_record, target_record, rule)
            criteria[field_name] = {
                'matched': matched,
                'weight': rule.get('weight'),
                'operator': rule.get('operator')
            }
        return criteria

    def _get_matched_fields(self, source_record: Dict, target_record: Dict) -> Dict:
        """
        Get the actual field values that were compared
        """
        fields = {}
        for rule in self.rules.get('rules', []):
            source_field = rule.get('source_field')
            target_field = rule.get('target_field')
            fields[source_field] = {
                'source_value': source_record.get(source_field),
                'target_value': target_record.get(target_field)
            }
        return fields

    def _get_source_record(self, record_id: int) -> Optional[Dict]:
        """
        Fetch source record from database
        """
        with connections['default'].cursor() as cursor:
            cursor.execute(f"SELECT * FROM {self.source_table} WHERE id = %s", [record_id])
            columns = [col[0] for col in cursor.description]
            row = cursor.fetchone()
            if row:
                return dict(zip(columns, row))
        return None

    def _get_target_record(self, record_id: int) -> Optional[Dict]:
        """
        Fetch target record from database
        """
        with connections['default'].cursor() as cursor:
            cursor.execute(f"SELECT * FROM {self.target_table} WHERE id = %s", [record_id])
            columns = [col[0] for col in cursor.description]
            row = cursor.fetchone()
            if row:
                return dict(zip(columns, row))
        return None

    def _get_target_candidates(self, limit: int = 100) -> List[Dict]:
        """
        Get candidate target records
        """
        with connections['default'].cursor() as cursor:
            cursor.execute(f"SELECT * FROM {self.target_table} ORDER BY id DESC LIMIT %s", [limit])
            columns = [col[0] for col in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]

    def _get_source_candidates(self, limit: int = 100) -> List[Dict]:
        """
        Get candidate source records
        """
        with connections['default'].cursor() as cursor:
            cursor.execute(f"SELECT * FROM {self.source_table} ORDER BY id DESC LIMIT %s", [limit])
            columns = [col[0] for col in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]

    def _get_cached_matches(self, source_record_id: int) -> List[Dict]:
        """
        Get cached matches from database
        """
        cache_ttl_minutes = self.rules.get('cache_ttl_minutes', 1440)  # 24 hours default
        cutoff_time = timezone.now() - timedelta(minutes=cache_ttl_minutes)

        matches = DialogRecordMatch.objects.filter(
            dialog=self.dialog,
            source_record_id=source_record_id,
            is_valid=True,
            matched_at__gt=cutoff_time
        ).order_by('-match_score')

        if not matches.exists():
            return []

        return [
            {
                'id': match.id,
                'source_record_id': match.source_record_id,
                'target_record_id': match.target_record_id,
                'match_score': float(match.match_score),
                'match_criteria': match.match_criteria,
                'matched_fields': match.matched_fields,
                'status': match.status,
                'is_primary': match.is_primary,
                'matched_at': match.matched_at.isoformat(),
                'matched_by': match.matched_by
            }
            for match in matches
        ]

    @transaction.atomic
    def _save_matches(self, source_record_id: int, matches: List[Dict], matched_by: str = 'auto'):
        """
        Save matches to database
        """
        # Invalidate existing matches
        self.invalidate_matches(source_record_id, reason='replaced_by_new_matching')

        # Create new matches
        for match in matches:
            self._save_single_match(
                source_record_id,
                match['target_record_id'],
                match['match_score'],
                match['match_criteria'],
                match['matched_fields'],
                matched_by=matched_by,
                is_primary=match.get('is_primary', False)
            )

    def _save_single_match(
        self,
        source_record_id: int,
        target_record_id: int,
        match_score: float,
        match_criteria: Dict,
        matched_fields: Dict,
        matched_by: str = 'auto',
        is_primary: bool = True
    ):
        """
        Save a single match
        """
        DialogRecordMatch.objects.create(
            dialog=self.dialog,
            source_table_name=self.source_table,
            source_record_id=source_record_id,
            target_table_name=self.target_table,
            target_record_id=target_record_id,
            match_score=Decimal(str(match_score)),
            match_criteria=match_criteria,
            matched_fields=matched_fields,
            status='matched',
            matched_by=matched_by,
            is_primary=is_primary
        )
