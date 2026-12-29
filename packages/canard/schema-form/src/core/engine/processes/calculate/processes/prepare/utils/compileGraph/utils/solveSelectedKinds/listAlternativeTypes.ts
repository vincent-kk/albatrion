import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { resolveGroup } from './resolveGroup';
import { isOnlyWithin } from './isOnlyWithin';

/**
 * List the types of the open alternatives that a field states: each `oneOf` and `anyOf` as one declaration that writes the
 * types of its branches together. One whose branches take any value now is left out.
 * @param selections - The declarations that apply, in total order.
 * @returns For each a copy of the declaration that states it, with these types.
 */
export const listAlternativeTypes = (
  selections: readonly ContributionInput[],
): readonly ContributionInput[] =>
  selections.flatMap((input) => {
    const { alternatives, admissionOnly, host } = input;
    if (!alternatives || isOnlyWithin(input) || admissionOnly || host.climbSteps > 0) return [];
    return alternatives.flatMap((group) => {
      const names = resolveGroup(group, selections);
      return names ? [{ ...input, kinds: { names, explicit: true } }] : [];
    });
  });
