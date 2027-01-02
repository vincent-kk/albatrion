import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Read the rank of a declaration in the coordinates of its template.
 * @param contribution - The declaration as the compiled form holds it.
 */
export function readRank({ authored }: ContributionInput): readonly number[] {
  return authored.declaration.order;
}
