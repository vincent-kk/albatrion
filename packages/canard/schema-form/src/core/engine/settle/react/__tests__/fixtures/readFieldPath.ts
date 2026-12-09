import type { Field } from '../../../../__tests__/step-reference/types';
import type { FieldPath } from '../../../types/address';

/**
 * Convert an occurrence's address to typed model tokens.
 * @param field - Occurrence with its concrete parent and item position.
 * @returns Token path distinguishing array positions from numeric object keys.
 */
export function readFieldPath(field: Field): FieldPath {
  const path: (string | number)[] = [];
  for (let current = field; current.parent; current = current.parent)
    path.push(current.itemIndex ?? current.name);
  return path.reverse();
}
