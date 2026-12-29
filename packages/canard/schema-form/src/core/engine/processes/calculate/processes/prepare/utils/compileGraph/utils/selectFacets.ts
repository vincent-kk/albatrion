import { selectSuppliers } from '../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from './readSupplierFacts';

/**
 * Select the contributions that supply facets to the field they are selected for (`selectSuppliers`): those hosted at the
 * field itself.
 * @param selections - Selected contributions in total order.
 * @returns The facet contributions, in the same order.
 */
export const selectFacets = (
  selections: readonly ContributionInput[],
): readonly ContributionInput[] =>
  selectSuppliers(selections, readSupplierFacts).filter(
    ({ host }) => host.climbSteps === 0 && host.group === undefined,
  );
