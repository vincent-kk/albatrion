import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Identify the fixed supplier for binding and for item admission.
 * @param settings - Applicable declarations in increasing setting precedence.
 * @returns The last formula supplier, including a blank formula, or undefined.
 */
export function readLastFormula(
  settings: readonly ContributionInput[],
): ContributionInput | undefined {
  for (let index = settings.length - 1; index >= 0; index--)
    if (settings[index].derived) return settings[index];
  return undefined;
}
