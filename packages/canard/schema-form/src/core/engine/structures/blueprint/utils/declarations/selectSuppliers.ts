import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { SupplierFacts } from '../../types/supplierFacts';
import { belongsToShape } from './belongsToShape';
import { isShape } from './isShape';

/**
 * Select the declarations that supply settings at one address: every conjunction, and all that belongs to the shape
 * (`belongsToShape`) when there is only one. What belongs to a shape is no shape of its own, and the empty field a host has
 * for a tag it does not state is one that supplies nothing.
 * @param declarations - The declarations that apply, in any form.
 * @param readFacts - Reads the facts of one.
 * @param hasSeveralShapes - Whether several open ways bring one of the shapes, so that it is not the only one.
 * @returns The suppliers, in the same order.
 */
export function selectSuppliers<Declaration>(
  declarations: readonly Declaration[],
  readFacts: (declaration: Declaration) => SupplierFacts,
  hasSeveralShapes = false,
): readonly Declaration[] {
  const facts = declarations.map(readFacts);
  const isSole =
    !hasSeveralShapes &&
    facts.filter(isShape).length === 1 &&
    !facts.some(({ isUnstatedTag }) => isUnstatedTag);
  return declarations.filter((_, index) => {
    const { isAdmissionOnly, context } = facts[index];
    if (isAdmissionOnly) return false;
    return (
      context === DECLARATION_CONTEXT_CONJUNCTION ||
      (isSole && belongsToShape(facts[index]))
    );
  });
}
