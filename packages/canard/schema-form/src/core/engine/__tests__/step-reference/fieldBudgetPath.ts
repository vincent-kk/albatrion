import type { BudgetPath } from './compareBudgetPaths';
import type { Field } from './types';

/**
 * Read a field's typed address before any membership change.
 * @param field - Runtime field in the current layout.
 * @returns Its path with array positions distinguished from property names.
 */
export function fieldBudgetPath(field: Field): BudgetPath {
  const path: (string | number)[] = [];
  for (
    let child: Field | undefined = field;
    child?.parent;
    child = child.parent
  )
    path.push(child.itemIndex ?? child.name);
  return path.reverse();
}
