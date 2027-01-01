import { compareNumberLists } from '../../../../../../../foundations/utils/compute/compareNumberLists';
import type { RankPath } from './types/rankPath';

/**
 * Compare two ranks from what they have in common down. The templates between can divide equal ranks at other steps, so the rest of
 * each is compared as one list.
 * @param left - A rank.
 * @param right - Another rank of the same reader, which keeps one path for equal ones that extend the same.
 * @returns Negative when `left` comes first, positive when `right` does, 0 for equal ranks.
 */
export function comparePaths(left: RankPath, right: RankPath): number {
  const ours: (readonly number[])[] = [];
  const theirs: (readonly number[])[] = [];
  let one: RankPath | undefined = left;
  let other: RankPath | undefined = right;
  while (one !== other) {
    const difference: number = (one?.depth ?? -1) - (other?.depth ?? -1);
    if (one && difference >= 0) {
      ours.push(one.steps);
      one = one.around;
    }
    if (other && difference <= 0) {
      theirs.push(other.steps);
      other = other.around;
    }
  }
  return compareNumberLists(ours.reverse().flat(), theirs.reverse().flat());
}
