import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Decide whether a formula requires support for writing an item or container.
 * @param input - A candidate or the fixed winner in setting order.
 * @returns True only for a formula that can request a value.
 */
export function canWriteFormula(input: ContributionInput | undefined): boolean {
  return input?.derived !== undefined && !input.derived.isBlank;
}
