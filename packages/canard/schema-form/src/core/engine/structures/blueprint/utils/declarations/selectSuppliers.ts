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
 * @returns The suppliers, in the same order; the given list where all are.
 */
export function selectSuppliers<Declaration>(
  declarations: readonly Declaration[],
  readFacts: (declaration: Declaration) => SupplierFacts,
  hasSeveralShapes = false,
): readonly Declaration[] {
  let shapes = 0;
  let hasUnstatedTag = false;
  let isEachConjunction = true;
  for (const declaration of declarations) {
    const facts = readFacts(declaration);
    if (isShape(facts)) shapes++;
    if (facts.isUnstatedTag) hasUnstatedTag = true;
    if (!isConjunction(facts)) isEachConjunction = false;
  }
  if (isEachConjunction) return declarations;
  const isSole = shapes === 1 && !hasSeveralShapes && !hasUnstatedTag;
  return declarations.filter((declaration) => {
    const facts = readFacts(declaration);
    return (
      isConjunction(facts) ||
      (isSole && !facts.isAdmissionOnly && belongsToShape(facts))
    );
  });
}

/** Tell a declaration that supplies settings whatever stands beside it. */
const isConjunction = ({ context, isAdmissionOnly }: SupplierFacts): boolean =>
  context === DECLARATION_CONTEXT_CONJUNCTION && !isAdmissionOnly;
