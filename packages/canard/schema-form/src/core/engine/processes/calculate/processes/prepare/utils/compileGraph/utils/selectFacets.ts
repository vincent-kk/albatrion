import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Select the contributions that supply facets to the field they are selected for (MODEL 110): hosted at the field
 * itself, not admission-only, and joining as a conjunction or as the sole declaration of a shape.
 * @param selections - Selected contributions in total order.
 * @returns The facet contributions, in the same order.
 */
export function selectFacets(selections: readonly ContributionInput[]): readonly ContributionInput[] {
  let shapes = 0;
  let last: ContributionInput | undefined;
  for (const selection of selections)
    if (selection.role === DECLARATION_ROLE_DECLARATION && !selection.admissionOnly) (shapes++, (last = selection));
  const sole = shapes === 1 ? last : undefined;
  return selections.filter((selection) =>
    selection.host.climbSteps === 0 && selection.host.group === undefined && !selection.admissionOnly
    && (selection.declarationContext === DECLARATION_CONTEXT_CONJUNCTION || selection === sole));
}
