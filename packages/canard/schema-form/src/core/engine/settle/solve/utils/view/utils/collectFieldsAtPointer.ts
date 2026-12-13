import type { ProjectedField } from '../../../types/projectedField';
import { selectProjectedChildren } from '../../projection/utils/selectProjectedChildren';

/**
 * Collect the occurrences at a pointer, live or not, by descending the public children along it.
 * The descent is breadth first, children in projection order, and stops at each occurrence whose
 * pointer equals the target; the caller decides which occurrence answers.
 * @param root - The projected tree of the Solve
 * @param pointer - Concrete data pointer
 * @returns The occurrences at the pointer in that order; empty when none exists
 */
export function collectFieldsAtPointer(
  root: ProjectedField,
  pointer: string,
): ProjectedField[] {
  const fields: ProjectedField[] = [];
  const pending = [root];
  for (const field of pending) {
    if (field.pointer === pointer) fields.push(field);
    else pending.push(...selectProjectedChildren(field, pointer, 'public'));
  }
  return fields;
}
