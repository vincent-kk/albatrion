import { compareDeclarations } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Compare two contributions by the model's rank of their authors. A control or group element compares at its author.
 * @param left - A contribution
 * @param right - A contribution
 * @returns Negative when `left` ranks first, positive when `right` does, 0 for one author or at one rank
 */
export function compareAuthoredOrder(
  left: ContributionInput,
  right: ContributionInput,
): number {
  return compareDeclarations(left.authored.declaration, right.authored.declaration);
}
