import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import { selectSuppliers } from '../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../../../../../structures/contract/utils/declarations/readSupplierFacts';

/**
 * Select the contributions that supply facets to the field they are selected for (`selectSuppliers`): its own and what the field around
 * it addresses to it (`controls.fields`), but no element of a virtual group.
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
  !selections[0].isGroupElement
    ? selections
    : selectSuppliers(selections, readSupplierFacts, hasSeveralShapes).filter(({ isGroupElement }) => !isGroupElement);
