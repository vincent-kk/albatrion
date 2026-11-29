import type { FoldedSlot } from '../../../../__tests__/step-reference/itemFoldState';
import type { Field } from '../../../../__tests__/step-reference/types';

/**
 * Recognize positions of the selected fold rather than the oracle's merged template placeholders.
 * @param field - A reference occurrence that may be under a switched item fold
 * @returns Whether the child belongs to that selected fold's stored shape
 */
export const isBoundReferencePlace = (field: Field): boolean => {
  for (let child = field; child.parent; child = child.parent) {
    const fold = (child.parent.slot as FoldedSlot).itemFold;
    const container = child.itemIndex === undefined ? 'object' : 'array';
    if (fold && !fold.key.split(',').includes(container)) return false;
  }
  return true;
};
