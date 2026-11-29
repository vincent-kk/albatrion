import { isArrayTemplate } from './isArrayTemplate';
import type { Field } from './types';

/**
 * Identify a statically non-nullable scalar or union item with a stored empty slot.
 * @param field - Occurrence whose authored template fixes its leaf behavior.
 * @returns Whether null is the empty storage marker for this item.
 */
export function isArrayLeaf(field: Field): boolean {
  const types = field.template.base.types;
  return (
    isArrayTemplate(field.parent?.template) &&
    !field.template.base.nullable &&
    types !== undefined &&
    !types.includes('null') &&
    (types.length > 1 || (types[0] !== 'object' && types[0] !== 'array'))
  );
}
