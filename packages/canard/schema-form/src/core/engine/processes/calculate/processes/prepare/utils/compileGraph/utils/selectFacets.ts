import { selectSuppliers } from '../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../../../../../structures/contract/utils/declarations/readSupplierFacts';

/**
 * Select the contributions that supply facets to the field they are selected for (`selectSuppliers`): those hosted at the
 * field itself.
 * @param selections - Selected contributions in total order.
 * @param hasSeveralShapes - Whether several open ways bring one of the shapes, so that it is not the only one.
 * @returns The facet contributions, in the same order.
 */
export const selectFacets = (
  selections: readonly ContributionInput[],
  hasSeveralShapes?: boolean,
): readonly ContributionInput[] =>
  selectSuppliers(selections, readSupplierFacts, hasSeveralShapes).filter(
    ({ host }) => host.climbSteps === 0 && host.group === undefined,
  );
