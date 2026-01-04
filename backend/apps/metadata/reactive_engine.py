"""
Reactive Engine - ID-based reactive system for metadata-driven UI
Handles action mappings, calculations, and conditional logic
"""
import time
import traceback
import re
from typing import Dict, Any, List, Optional
from decimal import Decimal, InvalidOperation
from django.db import transaction
from .models import (
    ActionMapping, CalculationRule, ConditionalRule,
    ActionLog, ErrorLog, ColumnMetadata, ButtonMetadata
)


class CalculationEngine:
    """
    Handles reactive calculations between UI elements
    """

    def __init__(self, context_data: Dict[str, Any]):
        """
        Args:
            context_data: Dictionary mapping UI IDs to their current values
        """
        self.context_data = context_data

    def execute_calculation(self, rule: CalculationRule) -> Optional[Any]:
        """
        Execute a calculation rule and return the result
        """
        try:
            if rule.operator == 'custom' and rule.expression:
                return self._execute_custom_expression(rule)
            else:
                return self._execute_operator(rule)
        except Exception as e:
            print(f"❌ Calculation error for rule '{rule.rule_name}': {e}")
            return None

    def _execute_custom_expression(self, rule: CalculationRule) -> Any:
        """
        Execute a custom Python expression with ID placeholders
        Example: "({COL_price} * {COL_qty}) * (1 + {VAT_RATE})"
        """
        expression = rule.expression

        # Replace {ID} placeholders with actual values
        for key, value in self.context_data.items():
            placeholder = f"{{{key}}}"
            if placeholder in expression:
                # Convert to number if possible
                try:
                    num_value = float(value) if value is not None else 0
                    expression = expression.replace(placeholder, str(num_value))
                except (ValueError, TypeError):
                    # If not a number, treat as string
                    expression = expression.replace(placeholder, f"'{value}'")

        # Evaluate the expression safely
        try:
            result = eval(expression, {"__builtins__": {}})
            return self._format_result(result, rule.decimal_places)
        except Exception as e:
            raise ValueError(f"Invalid expression: {expression}. Error: {e}")

    def _execute_operator(self, rule: CalculationRule) -> Any:
        """
        Execute a standard operator (+, -, *, /, etc.)
        """
        # Get operand values
        values = []
        for operand in rule.operands:
            if isinstance(operand, str) and operand in self.context_data:
                # It's a UI ID reference
                value = self.context_data[operand]
            else:
                # It's a static value
                value = operand

            # Convert to number
            try:
                values.append(float(value) if value is not None else 0)
            except (ValueError, TypeError):
                raise ValueError(f"Cannot convert operand {operand} to number")

        if len(values) < 2:
            raise ValueError("At least 2 operands required for calculation")

        # Apply operator
        result = values[0]
        for value in values[1:]:
            if rule.operator == 'add':
                result += value
            elif rule.operator == 'subtract':
                result -= value
            elif rule.operator == 'multiply':
                result *= value
            elif rule.operator == 'divide':
                if value == 0:
                    raise ValueError("Division by zero")
                result /= value
            elif rule.operator == 'power':
                result **= value
            elif rule.operator == 'modulo':
                result %= value

        return self._format_result(result, rule.decimal_places)

    def _format_result(self, result: Any, decimal_places: int) -> Any:
        """Format the result to specified decimal places"""
        try:
            if isinstance(result, (int, float)):
                return round(float(result), decimal_places)
            return result
        except:
            return result


class ConditionalEngine:
    """
    Handles conditional logic for reactive actions
    """

    def __init__(self, context_data: Dict[str, Any]):
        self.context_data = context_data

    def evaluate_condition(self, rule: ConditionalRule) -> bool:
        """
        Evaluate a conditional rule and return True/False
        """
        try:
            if rule.condition_type == 'custom' and rule.custom_condition:
                return self._evaluate_custom_condition(rule)
            else:
                return self._evaluate_standard_condition(rule)
        except Exception as e:
            print(f"❌ Condition evaluation error for rule '{rule.rule_name}': {e}")
            return False

    def _evaluate_custom_condition(self, rule: ConditionalRule) -> bool:
        """
        Evaluate a custom Python condition with ID placeholders
        Example: "{COL_price} > 100 and {COL_stock} > 0"
        """
        condition = rule.custom_condition

        # Replace {ID} placeholders with actual values
        for key, value in self.context_data.items():
            placeholder = f"{{{key}}}"
            if placeholder in condition:
                # Convert to appropriate type
                if isinstance(value, str):
                    condition = condition.replace(placeholder, f"'{value}'")
                else:
                    condition = condition.replace(placeholder, str(value))

        # Evaluate the condition safely
        try:
            result = eval(condition, {"__builtins__": {}})
            return bool(result)
        except Exception as e:
            raise ValueError(f"Invalid condition: {condition}. Error: {e}")

    def _evaluate_standard_condition(self, rule: ConditionalRule) -> bool:
        """
        Evaluate a standard condition (equals, greater, etc.)
        """
        # Get the value to check
        condition_value = self.context_data.get(rule.condition_id)

        # Get the comparison value
        compare_value = rule.condition_value
        # Check if compare_value is also a UI ID
        if compare_value in self.context_data:
            compare_value = self.context_data[compare_value]

        # Perform comparison
        if rule.condition_type == 'equals':
            return str(condition_value) == str(compare_value)
        elif rule.condition_type == 'not_equals':
            return str(condition_value) != str(compare_value)
        elif rule.condition_type == 'greater':
            return float(condition_value or 0) > float(compare_value or 0)
        elif rule.condition_type == 'greater_equal':
            return float(condition_value or 0) >= float(compare_value or 0)
        elif rule.condition_type == 'less':
            return float(condition_value or 0) < float(compare_value or 0)
        elif rule.condition_type == 'less_equal':
            return float(condition_value or 0) <= float(compare_value or 0)
        elif rule.condition_type == 'contains':
            return str(compare_value) in str(condition_value or '')
        elif rule.condition_type == 'not_contains':
            return str(compare_value) not in str(condition_value or '')
        elif rule.condition_type == 'is_empty':
            return not condition_value or str(condition_value).strip() == ''
        elif rule.condition_type == 'is_not_empty':
            return bool(condition_value and str(condition_value).strip())

        return False


class ActionExecutor:
    """
    Executes reactive actions on UI elements
    """

    def __init__(self, user=None, db_alias='default'):
        self.user = user
        self.db_alias = db_alias

    def execute_action(
        self,
        mapping: ActionMapping,
        input_data: Dict[str, Any],
        context_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Execute a single action mapping

        Returns:
            Dictionary with execution result
        """
        start_time = time.time()
        result = {
            'success': False,
            'output_data': None,
            'error': None
        }

        try:
            # Check condition if specified
            if mapping.condition:
                condition_engine = ConditionalEngine(context_data)
                # Parse simple condition (e.g., "value > 100")
                # For now, we'll skip complex condition parsing
                pass

            # Execute based on action type
            if mapping.action_type == 'set_value':
                result['output_data'] = self._execute_set_value(mapping, input_data, context_data)
            elif mapping.action_type == 'calculate':
                result['output_data'] = self._execute_calculate(mapping, input_data, context_data)
            elif mapping.action_type == 'trigger_function':
                result['output_data'] = self._execute_function(mapping, input_data, context_data)
            elif mapping.action_type in ['open', 'close', 'show', 'hide', 'toggle']:
                result['output_data'] = {'action': mapping.action_type, 'config': mapping.action_config}
            elif mapping.action_type == 'refresh':
                result['output_data'] = {'action': 'refresh', 'target_id': mapping.target_id}
            else:
                result['output_data'] = {'action': mapping.action_type, 'config': mapping.action_config}

            result['success'] = True

        except Exception as e:
            result['error'] = str(e)
            result['success'] = False
            print(f"❌ Action execution error: {e}")
            traceback.print_exc()

        # Log the action
        execution_time = int((time.time() - start_time) * 1000)
        self._log_action(mapping, input_data, result, execution_time)

        return result

    def _execute_set_value(
        self,
        mapping: ActionMapping,
        input_data: Dict[str, Any],
        context_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute a set_value action"""
        config = mapping.action_config or {}
        value = config.get('value')

        # Check if value is a reference to another UI ID
        if isinstance(value, str) and value in context_data:
            value = context_data[value]

        return {
            'target_id': mapping.target_id,
            'value': value
        }

    def _execute_calculate(
        self,
        mapping: ActionMapping,
        input_data: Dict[str, Any],
        context_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute a calculation action"""
        config = mapping.action_config or {}
        rule_name = config.get('calculation_rule')

        if not rule_name:
            raise ValueError("calculation_rule not specified in action_config")

        try:
            rule = CalculationRule.objects.get(rule_name=rule_name, is_active=True)
            calc_engine = CalculationEngine(context_data)
            result = calc_engine.execute_calculation(rule)

            return {
                'target_id': mapping.target_id,
                'value': result
            }
        except CalculationRule.DoesNotExist:
            raise ValueError(f"Calculation rule '{rule_name}' not found")

    def _execute_function(
        self,
        mapping: ActionMapping,
        input_data: Dict[str, Any],
        context_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute a Python function"""
        config = mapping.action_config or {}
        function_name = config.get('function_name')

        if not function_name:
            raise ValueError("function_name not specified in action_config")

        # Import and execute the function
        try:
            from apps.metadata import kolonentegrasyonlari
            func = getattr(kolonentegrasyonlari, function_name)

            # Execute function
            row_id = input_data.get('row_id')
            result = func(row_id=row_id, request_data=input_data, db_alias=self.db_alias)

            return {
                'target_id': mapping.target_id,
                'function_result': result
            }
        except AttributeError:
            raise ValueError(f"Function '{function_name}' not found in kolonentegrasyonlari.py")

    def _log_action(
        self,
        mapping: ActionMapping,
        input_data: Dict[str, Any],
        result: Dict[str, Any],
        execution_time_ms: int
    ):
        """Log the action execution"""
        try:
            ActionLog.objects.create(
                user=self.user,
                source_id=mapping.source_id,
                target_id=mapping.target_id,
                action_type=mapping.action_type,
                action_mapping=mapping,
                input_data=input_data,
                output_data=result.get('output_data'),
                execution_time_ms=execution_time_ms,
                success=result['success']
            )
        except Exception as e:
            print(f"❌ Failed to log action: {e}")


class ReactiveEngine:
    """
    Main reactive engine - coordinates all reactive actions
    """

    def __init__(self, user=None, db_alias='default'):
        self.user = user
        self.db_alias = db_alias
        self.action_executor = ActionExecutor(user, db_alias)

    def trigger_event(
        self,
        source_id: str,
        event_type: str,
        input_data: Dict[str, Any],
        context_data: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        """
        Trigger an event from a source UI element

        Args:
            source_id: UI ID that triggered the event
            event_type: Type of event (click, change, blur, etc.)
            input_data: Data from the event
            context_data: Current state of all UI elements {ui_id: value}

        Returns:
            List of action results
        """
        results = []

        try:
            # Find all action mappings for this source
            mappings = ActionMapping.objects.filter(
                source_id=source_id,
                source_event=event_type,
                is_active=True
            ).order_by('order')

            print(f"🔍 Found {mappings.count()} action mappings for {source_id}:{event_type}")

            # Execute each action
            for mapping in mappings:
                # Check if action has a conditional rule
                conditional_rules = ConditionalRule.objects.filter(
                    then_action_mapping=mapping,
                    is_active=True
                ) | ConditionalRule.objects.filter(
                    else_action_mapping=mapping,
                    is_active=True
                )

                should_execute = True
                if conditional_rules.exists():
                    # Evaluate condition
                    for rule in conditional_rules:
                        cond_engine = ConditionalEngine(context_data)
                        condition_met = cond_engine.evaluate_condition(rule)

                        # Check which action should execute
                        if condition_met and rule.then_action_mapping == mapping:
                            should_execute = True
                        elif not condition_met and rule.else_action_mapping == mapping:
                            should_execute = True
                        else:
                            should_execute = False

                if should_execute:
                    result = self.action_executor.execute_action(
                        mapping, input_data, context_data
                    )
                    results.append({
                        'mapping_id': mapping.id,
                        'source_id': mapping.source_id,
                        'target_id': mapping.target_id,
                        'action_type': mapping.action_type,
                        **result
                    })

            # Auto-execute calculation rules for affected IDs
            self._auto_calculate(context_data, results)

        except Exception as e:
            print(f"❌ Reactive engine error: {e}")
            traceback.print_exc()
            self._log_error(source_id, event_type, str(e), traceback.format_exc(), input_data)

        return results

    def _auto_calculate(self, context_data: Dict[str, Any], results: List[Dict[str, Any]]):
        """
        Automatically execute calculation rules when their operands change
        """
        # Get all active auto-calculation rules
        calc_rules = CalculationRule.objects.filter(
            is_active=True,
            auto_calculate=True
        )

        for rule in calc_rules:
            # Check if any operand was updated in this event
            for operand in rule.operands:
                if isinstance(operand, str) and operand in context_data:
                    # This operand might have been updated, recalculate
                    calc_engine = CalculationEngine(context_data)
                    result = calc_engine.execute_calculation(rule)

                    if result is not None:
                        results.append({
                            'mapping_id': None,
                            'source_id': 'auto_calculation',
                            'target_id': rule.target_id,
                            'action_type': 'calculate',
                            'success': True,
                            'output_data': {
                                'target_id': rule.target_id,
                                'value': result,
                                'calculation_rule': rule.rule_name
                            }
                        })
                    break  # Only calculate once per rule

    def _log_error(
        self,
        source_id: str,
        event_type: str,
        error_message: str,
        stack_trace: str,
        request_data: Dict[str, Any]
    ):
        """Log an error"""
        try:
            ErrorLog.objects.create(
                user=self.user,
                severity='error',
                source_id=source_id,
                action_id=f"{source_id}:{event_type}",
                error_message=error_message,
                error_type='ReactiveEngineError',
                stack_trace=stack_trace,
                request_data=request_data
            )
        except Exception as e:
            print(f"❌ Failed to log error: {e}")
