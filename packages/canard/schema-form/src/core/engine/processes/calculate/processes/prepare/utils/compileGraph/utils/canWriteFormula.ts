import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Distinguish a formula that can write from a blank declaration observed only for its identity.
 * @param input - A candidate or the fixed winner in setting order.
 * @returns True only for a formula that can request a value.
 */
export function canWriteFormula(input: ContributionInput | undefined): boolean {
  return input?.derived !== undefined && !input.derived.isBlank;
}
