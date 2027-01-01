import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { type TypesByAlternative, resolveGroup } from './resolveGroup';
import { isOnlyWithin } from './isOnlyWithin';
import type { OpenPlaces } from './readWithin';

/**
 * List the types of the open alternatives that a field states: each `oneOf` and `anyOf` as one declaration that writes the
 * types of its branches together. One whose branches take any value now is left out.
 * @param selections - The declarations that apply, in total order.
 * @param places - The alternatives around the pieces by their open ways.
 * @returns For each a copy of the declaration that states it, with these types and this one group of alternatives.
 */
export const listAlternativeTypes = (
  selections: readonly ContributionInput[],
  places?: OpenPlaces,
): readonly ContributionInput[] => {
  if (!selections.some(({ alternatives }) => alternatives)) return EMPTY_ARRAY;
  const known: TypesByAlternative = new Map();
  return selections.flatMap((input) => {
    const { alternatives, admissionOnly, host } = input;
    if (!alternatives || isOnlyWithin(input, places) || admissionOnly || host.climbSteps > 0) return [];
    return alternatives.flatMap((group) => {
      const names = resolveGroup(group, selections, places, known);
      return names ? [{ ...input, alternatives: [group], kinds: { names, explicit: true } }] : [];
    });
  });
};
