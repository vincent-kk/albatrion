import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../structures/contract/types/graphInput';

/**
 * Select the contributions whose schemas merge into the field's own schema: the field's own declarations that are
 * not admission-only and either join as a conjunction or are the sole shape among the selected declarations.
 * @param selections - Selected contributions in total order
 * @returns The schema facets, in the same order
 */
export function selectSchemaFacets(
  selections: readonly ContributionInput[],
): ContributionInput[] {
  const shapes = selections.filter(({ role, admissionOnly }) => role === DECLARATION_ROLE_DECLARATION && !admissionOnly);
  const sole = shapes.length === 1 ? shapes[0] : undefined;
  return selections.filter(
    (selection) =>
      selection.host.climbSteps === 0 &&
      selection.host.group === undefined &&
      !selection.admissionOnly &&
      (selection.declarationContext === DECLARATION_CONTEXT_CONJUNCTION || selection === sole),
  );
}
