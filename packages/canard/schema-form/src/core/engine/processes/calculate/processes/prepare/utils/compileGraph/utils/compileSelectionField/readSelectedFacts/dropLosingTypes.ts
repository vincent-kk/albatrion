import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';
import type { LosingTypes } from './listLosingTypes';

/**
 * Leave out what gives way in a conflict of types, as if its conditions were off: the declarations that state a losing type, and the
 * alternatives of a declaration that stays.
 * @param applied - The contributions that apply; read only.
 * @param losing - What gives way.
 * @returns The contributions that decide the node. A declaration without its alternatives is a copy, in every list the same one.
 */
export function dropLosingTypes(
  applied: AppliedContributions,
  { ids, groups }: LosingTypes,
): AppliedContributions {
  const copies = new Map<ContributionInput, ContributionInput>();
  const cut = (input: ContributionInput): ContributionInput => {
    if (!input.alternatives?.some((group) => groups.has(group))) return input;
    const alternatives = input.alternatives.filter((group) => !groups.has(group));
    const copy = copies.get(input) ?? { ...input, alternatives: alternatives.length > 0 ? alternatives : undefined };
    copies.set(input, copy);
    return copy;
  };
  const isLeft = ({ id }: ContributionInput) => !ids.has(id);
  const left = applied.contributions.filter(({ input }) => isLeft(input));
  const contributions = left.map((one) => ({ ...one, input: cut(one.input) }));
  return {
    ...applied,
    contributions,
    types: applied.types?.filter(isLeft).map(cut),
    within: applied.within && new Map([...applied.within].map(([input, around]) => [cut(input), around])),
    later: applied.later && new Set(contributions.filter((_, index) => applied.later!.has(left[index]))),
  };
}
