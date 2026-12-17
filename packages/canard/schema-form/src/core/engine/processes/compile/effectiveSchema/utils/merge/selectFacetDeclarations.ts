import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';

/**
 * Keep the declarations that supply facets at one address after gate selection.
 * @param eligible - Gate-eligible declarations in authored order
 * @returns Conjunctions and the sole structural declaration, when there is only one shape
 */
export const selectFacetDeclarations = <
  Declaration extends PropertyDeclaration,
>(
  eligible: readonly Declaration[],
): readonly Declaration[] => {
  const shapes = eligible.filter(
    ({ role, isAdmissionOnly }) => role === DECLARATION_ROLE_DECLARATION && !isAdmissionOnly,
  );
  const sole = shapes.length === 1 ? shapes[0] : undefined;
  return eligible.filter(
    (declaration) =>
      !declaration.isAdmissionOnly &&
      (declaration.context === DECLARATION_CONTEXT_CONJUNCTION || declaration === sole),
  );
};
