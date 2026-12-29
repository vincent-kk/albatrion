import type { PropertyDeclaration } from '../../types/node';
import { selectSuppliers } from './selectSuppliers';

/**
 * Keep the declarations that supply facets at one address after gate selection.
 * @param eligible - Gate-eligible declarations in authored order
 * @returns The declarations `selectSuppliers` selects
 */
export const selectFacetDeclarations = <
  Declaration extends PropertyDeclaration,
>(
  eligible: readonly Declaration[],
): readonly Declaration[] =>
  selectSuppliers(eligible, (declaration) => declaration);
