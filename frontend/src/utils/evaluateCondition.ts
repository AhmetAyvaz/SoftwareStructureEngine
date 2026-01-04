import { VisibilityRule } from '@/types';

/**
 * Evaluates a condition string against row data (LEGACY)
 * Example conditions:
 * - "status==active"
 * - "amount>1000"
 * - "is_approved==true"
 */
export function evaluateCondition(
  condition: string | undefined,
  rowData: Record<string, any>
): boolean {
  if (!condition) return true;

  try {
    // Parse condition (e.g., "status==active" -> ["status", "==", "active"])
    const match = condition.match(/^(\w+)\s*(==|!=|>|>=|<|<=)\s*(.+)$/);

    if (!match) {
      console.warn('Invalid condition format:', condition);
      return true;
    }

    const [, field, operator, valueStr] = match;
    const rowValue = rowData[field];
    let compareValue: any = valueStr.trim();

    // Convert value to appropriate type
    if (compareValue === 'true') compareValue = true;
    else if (compareValue === 'false') compareValue = false;
    else if (compareValue === 'null') compareValue = null;
    else if (!isNaN(Number(compareValue))) compareValue = Number(compareValue);
    else compareValue = compareValue.replace(/^['"]|['"]$/g, ''); // Remove quotes

    // Evaluate based on operator
    switch (operator) {
      case '==':
        return rowValue == compareValue;
      case '!=':
        return rowValue != compareValue;
      case '>':
        return Number(rowValue) > Number(compareValue);
      case '>=':
        return Number(rowValue) >= Number(compareValue);
      case '<':
        return Number(rowValue) < Number(compareValue);
      case '<=':
        return Number(rowValue) <= Number(compareValue);
      default:
        return true;
    }
  } catch (error) {
    console.error('Error evaluating condition:', condition, error);
    return true;
  }
}

/**
 * Evaluates visibility rules (NEW VISUAL SYSTEM) against row data
 * Supports:
 * - Multiple conditions with AND/OR logic
 * - Special fields (__lock_status__, __user_role__)
 * - Smart operators based on field type
 */
export function evaluateVisibilityRules(
  rules: VisibilityRule[] | null | undefined,
  rowData: Record<string, any>,
  confirmedDroplists?: Record<string, boolean>,
  userRole?: string
): boolean {
  // If no rules, button is always visible
  if (!rules || rules.length === 0) {
    return true;
  }

  // Evaluate each rule
  const results: { result: boolean; logicOperator?: 'AND' | 'OR' }[] = [];

  for (const rule of rules) {
    const fieldValue = getFieldValue(rule.field, rowData, confirmedDroplists, userRole);
    const result = evaluateSingleCondition(fieldValue, rule.operator, rule.value);

    results.push({
      result,
      logicOperator: rule.logicOperator,
    });
  }

  // Apply logic operators to combine results
  let finalResult = results[0].result;

  for (let i = 1; i < results.length; i++) {
    const prevLogic = results[i - 1].logicOperator;
    const currentResult = results[i].result;

    if (prevLogic === 'AND') {
      finalResult = finalResult && currentResult;
    } else if (prevLogic === 'OR') {
      finalResult = finalResult || currentResult;
    }
  }

  return finalResult;
}

/**
 * Get the value for a field from row data or special fields
 */
function getFieldValue(
  field: string,
  rowData: Record<string, any>,
  confirmedDroplists?: Record<string, boolean>,
  userRole?: string
): any {
  // Special field: Lock status
  if (field === '__lock_status__') {
    if (!confirmedDroplists) {
      return 'unlocked';
    }
    // Check if ANY column is locked
    return Object.keys(confirmedDroplists).length > 0 ? 'locked' : 'unlocked';
  }

  // Special field: User role
  if (field === '__user_role__') {
    return userRole || 'user';
  }

  // Special field: Record count (not applicable for single row, return 1)
  if (field === '__record_count__') {
    return 1;
  }

  // Regular column field
  return rowData[field];
}

/**
 * Evaluate a single condition
 */
function evaluateSingleCondition(
  fieldValue: any,
  operator: string,
  compareValue: string
): boolean {
  // Handle empty/filled operators
  if (operator === 'empty') {
    return fieldValue == null || fieldValue === '' || (Array.isArray(fieldValue) && fieldValue.length === 0);
  }

  if (operator === 'filled') {
    return fieldValue != null && fieldValue !== '' && !(Array.isArray(fieldValue) && fieldValue.length === 0);
  }

  // Convert field value to string for comparison (if not null/undefined)
  const fieldValueStr = fieldValue == null ? '' : String(fieldValue);

  // Equality operators
  if (operator === '==') {
    // Try to compare as the same type
    if (typeof fieldValue === 'boolean') {
      return fieldValue === (compareValue.toLowerCase() === 'true');
    } else if (typeof fieldValue === 'number') {
      const numValue = parseFloat(compareValue);
      return !isNaN(numValue) && fieldValue === numValue;
    } else {
      return fieldValueStr === compareValue;
    }
  }

  if (operator === '!=') {
    // Inverse of ==
    if (typeof fieldValue === 'boolean') {
      return fieldValue !== (compareValue.toLowerCase() === 'true');
    } else if (typeof fieldValue === 'number') {
      const numValue = parseFloat(compareValue);
      return isNaN(numValue) || fieldValue !== numValue;
    } else {
      return fieldValueStr !== compareValue;
    }
  }

  // Numeric comparison operators
  if (operator === '>' || operator === '<' || operator === '>=' || operator === '<=') {
    const fieldNum = parseFloat(fieldValueStr);
    const compareNum = parseFloat(compareValue);

    if (isNaN(fieldNum) || isNaN(compareNum)) {
      return false;
    }

    switch (operator) {
      case '>':
        return fieldNum > compareNum;
      case '<':
        return fieldNum < compareNum;
      case '>=':
        return fieldNum >= compareNum;
      case '<=':
        return fieldNum <= compareNum;
    }
  }

  // String operators
  if (operator === 'contains') {
    return fieldValueStr.toLowerCase().includes(compareValue.toLowerCase());
  }

  // Default: condition not met
  return false;
}
