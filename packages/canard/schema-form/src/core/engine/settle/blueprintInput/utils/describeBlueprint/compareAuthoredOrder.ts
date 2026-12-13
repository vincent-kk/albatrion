import type { ContributionInput } from '../../../types/engineContract/formInput';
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
  const a = contributionSources.get(left)?.declaration;
  const b = contributionSources.get(right)?.declaration;
  if (!a || !b) throw new Error('A contribution was not described by describeBlueprint');
  const length = Math.min(a.order.length, b.order.length);
  for (let index = 0; index < length; index++) {
    const difference = a.order[index] - b.order[index];
    if (difference) return difference;
  }
  return a.order.length - b.order.length || a.id - b.id;
}
