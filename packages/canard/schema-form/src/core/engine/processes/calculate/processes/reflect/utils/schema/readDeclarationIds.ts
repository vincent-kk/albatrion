import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Read the authored identities of selected contributions, as the record's selected declaration identities: a
 * control or group element reads its author's identity.
 * @param selections - Contributions in total order
 * @returns One identity per contribution, in the same order
 */
export function readDeclarationIds(
  selections: readonly ContributionInput[],
): readonly number[] {
  return selections.map(({ authored }) => authored.declaration.id);
}
