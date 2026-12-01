import type { PropertyDeclaration } from '../../../types/node';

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
  const shapes = eligible.filter(({ role }) => role === 'declaration');
  const sole = shapes.length === 1 ? shapes[0] : undefined;
  return eligible.filter(
    (declaration) =>
      declaration.context === 'conjunction' || declaration === sole,
  );
};
