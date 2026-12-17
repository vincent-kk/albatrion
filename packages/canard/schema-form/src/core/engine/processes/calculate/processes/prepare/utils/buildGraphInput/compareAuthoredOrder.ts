import { compareDeclarations } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Compare two contributions in the model's total order, which is the order of their authors. A control or group
 * element compares at its author.
 * @param left - A contribution
 * @param right - A contribution
 * @returns Negative when `left` is authored first, positive when `right` is, 0 for one author
 */
export function compareAuthoredOrder(
  left: ContributionInput,
  right: ContributionInput,
): number {
  return compareDeclarations(left.authored.declaration, right.authored.declaration);
}
