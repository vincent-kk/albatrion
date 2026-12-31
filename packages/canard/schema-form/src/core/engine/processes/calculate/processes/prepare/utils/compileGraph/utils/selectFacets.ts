import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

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
  // What always applies supplies alone as well, and most fields have one declaration.
  selections.length === 1 &&
  selections[0].declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
  !selections[0].admissionOnly &&
  isHosted(selections[0])
    ? selections
    : selectSuppliers(selections, readSupplierFacts, hasSeveralShapes).filter(isHosted);

/** Tell a contribution of the field itself from one that another field or a group addresses to it. */
const isHosted = ({ host }: ContributionInput): boolean =>
  host.climbSteps === 0 && host.group === undefined;
