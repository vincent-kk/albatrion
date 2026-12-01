import type { Field } from '../../../../__tests__/step-reference/types';

/**
 * Recognize children of the source's stored container shape.
 * @param field - A reference occurrence that may be under a different selected node type
 * @returns Whether the child belongs to that source owner's installed shape
 */
export const isBoundReferencePlace = (field: Field): boolean => {
  for (let child = field; child.parent; child = child.parent) {
    const type = child.parent.slot.nodeType;
    const container = child.itemIndex === undefined ? 'object' : 'array';
    if (type && type !== 'union' && type !== container &&
      child.parent.slot.raw === undefined) return false;
  }
  return true;
};
