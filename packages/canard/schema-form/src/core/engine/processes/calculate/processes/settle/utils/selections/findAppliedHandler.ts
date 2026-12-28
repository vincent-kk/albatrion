import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { InjectionRule } from '../../../../structures/state/types/injectionState';

/**
 * Find the one handler a field runs: the last by precedence among the declarations that apply.
 * @param rules - The handlers declared for the field, in increasing precedence.
 * @param applied - The declarations that apply; undefined for a field whose declarations always do.
 * @returns The handler's rule, or undefined when no declaration that applies has one.
 */
export function findAppliedHandler(
  rules: readonly InjectionRule[],
  applied: readonly ContributionInput[] | undefined,
): InjectionRule | undefined {
  for (let index = rules.length - 1; index >= 0; index--)
    if (!applied || applied.includes(rules[index].contribution))
      return rules[index];
  return undefined;
}
