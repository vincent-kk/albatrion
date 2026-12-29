import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../types/node';

/**
 * Keep the declarations that supply facets at one address after gate selection. The target of a reference belongs to the
 * shape that names it: it is no shape of its own, and supplies facets when that shape does.
 * @param eligible - Gate-eligible declarations in authored order
 * @returns Conjunctions and the sole structural declaration with its reference targets, when there is only one shape
 */
export const selectFacetDeclarations = <
  Declaration extends PropertyDeclaration,
>(
  eligible: readonly Declaration[],
): readonly Declaration[] => {
  const shapes = eligible.filter(
    ({ role, isAdmissionOnly }) => role === DECLARATION_ROLE_DECLARATION && !isAdmissionOnly,
  );
  const isSole = shapes.length === 1;
  return eligible.filter(
    (declaration) =>
      !declaration.isAdmissionOnly &&
      (declaration.context === DECLARATION_CONTEXT_CONJUNCTION ||
        (isSole && declaration.scope === DECLARATION_SCOPE_NODE)),
  );
};
