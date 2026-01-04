"""
Visibility Rules Evaluator
Evaluates button visibility rules against row data
"""
from typing import Dict, List, Any, Optional
import re


def evaluate_visibility_rules(
    rules: Optional[List[Dict[str, Any]]],
    row_data: Dict[str, Any],
    confirmed_droplists: Optional[Dict[str, Any]] = None,
    user_role: Optional[str] = None
) -> bool:
    """
    Evaluate visibility rules for a button against row data.

    Args:
        rules: List of visibility rules from ButtonMetadata.visibility_rules
        row_data: The row data to evaluate against
        confirmed_droplists: Dict of confirmed droplist columns for this row
        user_role: Current user's role (admin, user, manager, etc.)

    Returns:
        True if button should be visible, False otherwise
    """
    # If no rules, button is always visible
    if not rules or len(rules) == 0:
        return True

    # Evaluate each rule
    results = []
    for rule in rules:
        field = rule.get('field')
        operator = rule.get('operator')
        value = rule.get('value')

        # Get the field value from row data or special fields
        field_value = get_field_value(field, row_data, confirmed_droplists, user_role)

        # Evaluate the condition
        result = evaluate_condition(field_value, operator, value)
        results.append({
            'result': result,
            'logicOperator': rule.get('logicOperator', 'AND')
        })

    # Apply logic operators to combine results
    final_result = results[0]['result']

    for i in range(1, len(results)):
        prev_logic = results[i-1]['logicOperator']
        current_result = results[i]['result']

        if prev_logic == 'AND':
            final_result = final_result and current_result
        elif prev_logic == 'OR':
            final_result = final_result or current_result

    return final_result


def get_field_value(
    field: str,
    row_data: Dict[str, Any],
    confirmed_droplists: Optional[Dict[str, Any]],
    user_role: Optional[str]
) -> Any:
    """
    Get the value for a field from row data or special fields.

    Args:
        field: Field name (column name or special field like '__lock_status__')
        row_data: The row data
        confirmed_droplists: Dict of confirmed droplist columns
        user_role: Current user's role

    Returns:
        The field value
    """
    # Special field: Lock status
    if field == '__lock_status__':
        if confirmed_droplists is None:
            return 'unlocked'
        # Check if ANY column is locked
        return 'locked' if len(confirmed_droplists) > 0 else 'unlocked'

    # Special field: User role
    if field == '__user_role__':
        return user_role or 'user'

    # Special field: Record count (not applicable for single row, return 1)
    if field == '__record_count__':
        return 1

    # Regular column field
    return row_data.get(field)


def evaluate_condition(field_value: Any, operator: str, compare_value: str) -> bool:
    """
    Evaluate a single condition.

    Args:
        field_value: The actual value from the row
        operator: The comparison operator (==, !=, >, <, >=, <=, contains, empty, filled)
        compare_value: The value to compare against

    Returns:
        True if condition is met, False otherwise
    """
    # Handle empty/filled operators
    if operator == 'empty':
        return field_value is None or field_value == '' or field_value == []

    if operator == 'filled':
        return field_value is not None and field_value != '' and field_value != []

    # Convert field_value to string for comparison (if not None)
    if field_value is None:
        field_value_str = ''
    else:
        field_value_str = str(field_value)

    # Equality operators
    if operator == '==':
        # Try to compare as the same type
        if isinstance(field_value, bool):
            return field_value == (compare_value.lower() == 'true')
        elif isinstance(field_value, (int, float)):
            try:
                return field_value == float(compare_value)
            except (ValueError, TypeError):
                return False
        else:
            return field_value_str == compare_value

    if operator == '!=':
        # Inverse of ==
        if isinstance(field_value, bool):
            return field_value != (compare_value.lower() == 'true')
        elif isinstance(field_value, (int, float)):
            try:
                return field_value != float(compare_value)
            except (ValueError, TypeError):
                return True
        else:
            return field_value_str != compare_value

    # Numeric comparison operators
    if operator in ['>', '<', '>=', '<=']:
        try:
            field_num = float(field_value) if field_value not in [None, ''] else 0
            compare_num = float(compare_value)

            if operator == '>':
                return field_num > compare_num
            elif operator == '<':
                return field_num < compare_num
            elif operator == '>=':
                return field_num >= compare_num
            elif operator == '<=':
                return field_num <= compare_num
        except (ValueError, TypeError):
            return False

    # String operators
    if operator == 'contains':
        return compare_value.lower() in field_value_str.lower()

    # Default: condition not met
    return False


def check_button_visibility(
    button: 'ButtonMetadata',
    row_data: Dict[str, Any],
    confirmed_droplists: Optional[Dict[str, Any]] = None,
    user_role: Optional[str] = None
) -> bool:
    """
    High-level function to check if a button should be visible for a given row.

    Args:
        button: ButtonMetadata instance
        row_data: The row data to evaluate against
        confirmed_droplists: Dict of confirmed droplist columns for this row
        user_role: Current user's role

    Returns:
        True if button should be visible, False otherwise
    """
    # First check visibility_rules (new visual system)
    if button.visibility_rules:
        return evaluate_visibility_rules(
            button.visibility_rules,
            row_data,
            confirmed_droplists,
            user_role
        )

    # Fallback to legacy show_condition (text-based)
    if button.show_condition:
        return evaluate_legacy_condition(button.show_condition, row_data)

    # No conditions, always visible
    return True


def evaluate_legacy_condition(condition: str, row_data: Dict[str, Any]) -> bool:
    """
    Evaluate legacy text-based show_condition.
    This is the old system before visual condition builder.

    Args:
        condition: Text condition like "status==active"
        row_data: The row data

    Returns:
        True if condition is met, False otherwise
    """
    if not condition or condition.strip() == '':
        return True

    try:
        # Simple evaluation (this is the existing logic)
        # Replace column names with actual values
        eval_str = condition
        for key, value in row_data.items():
            # Escape the value for safe evaluation
            if isinstance(value, str):
                safe_value = f"'{value}'"
            elif value is None:
                safe_value = 'None'
            else:
                safe_value = str(value)

            # Replace column references
            eval_str = eval_str.replace(key, safe_value)

        # Evaluate the expression
        result = eval(eval_str)
        return bool(result)
    except Exception as e:
        # If evaluation fails, hide the button (safe default)
        print(f"⚠️ Error evaluating legacy condition '{condition}': {e}")
        return False
