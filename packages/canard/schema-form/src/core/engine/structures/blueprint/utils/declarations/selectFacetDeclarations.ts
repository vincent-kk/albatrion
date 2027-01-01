import type { PropertyDeclaration } from '../../types/node';
import { selectSuppliers } from './selectSuppliers';

/**
 * Keep the declarations that supply facets at one address after gate selection.
 * @param eligible - Gate-eligible declarations in authored order
 * @param hasSeveralShapes - Whether several open ways bring one of the shapes, so that it is not the only one.
 * @returns The declarations `selectSuppliers` selects
 */
export const selectFacetDeclarations = <
  Declaration extends PropertyDeclaration,
>(
  eligible: readonly Declaration[],
  hasSeveralShapes?: boolean,
): readonly Declaration[] =>
  selectSuppliers(eligible, (declaration) => declaration, hasSeveralShapes);
