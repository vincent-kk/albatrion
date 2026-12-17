import { CONTRIBUTION_NOT_DESCRIBED_MESSAGE } from '../../constants/errorMessages';
import type { ContributionInput } from '../../../../structures/contract/types/formInput';
import { contributionSources } from '../sources/contributionSources';

/**
 * Compare two contributions in the model's total order: their authors' rank paths lexicographically, a prefix
 * first, then the authors' identities. A control or group element compares at its author.
 * @param left - A described contribution
 * @param right - A described contribution
 * @returns Negative when `left` is authored first, positive when `right` is, 0 for one author
 * @throws Error when either contribution was not described by `describeBlueprint`
 */
export function compareAuthoredOrder(
  left: ContributionInput,
  right: ContributionInput,
): number {
  const leftDeclaration = contributionSources.get(left)?.declaration;
  const rightDeclaration = contributionSources.get(right)?.declaration;
  if (!leftDeclaration || !rightDeclaration) throw new Error(CONTRIBUTION_NOT_DESCRIBED_MESSAGE);
  const length = Math.min(leftDeclaration.order.length, rightDeclaration.order.length);
  for (let index = 0; index < length; index++) {
    const difference = leftDeclaration.order[index] - rightDeclaration.order[index];
    if (difference) return difference;
  }
  return leftDeclaration.order.length - rightDeclaration.order.length || leftDeclaration.id - rightDeclaration.id;
}
