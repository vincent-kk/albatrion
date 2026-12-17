import { compareDeclarations } from '../../../../../../structures/blueprint';
import { CONTRIBUTION_NOT_DESCRIBED_MESSAGE } from '../../constants/errorMessages';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { contributionSources } from '../sources/contributionSources';

/**
 * Compare two contributions in the model's total order, which is the order of their authors. A control or group
 * element compares at its author.
 * @param left - A described contribution
 * @param right - A described contribution
 * @returns Negative when `left` is authored first, positive when `right` is, 0 for one author
 * @throws Error when either contribution was not described by `buildGraphInput`
 */
export function compareAuthoredOrder(
  left: ContributionInput,
  right: ContributionInput,
): number {
  const leftDeclaration = contributionSources.get(left)?.declaration;
  const rightDeclaration = contributionSources.get(right)?.declaration;
  if (!leftDeclaration || !rightDeclaration) throw new Error(CONTRIBUTION_NOT_DESCRIBED_MESSAGE);
  return compareDeclarations(leftDeclaration, rightDeclaration);
}
