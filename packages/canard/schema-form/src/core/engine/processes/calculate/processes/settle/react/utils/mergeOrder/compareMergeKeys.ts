import { compareNumberLists } from '../../../../../../../foundations/utils/compute/compareNumberLists';
import type { MergeKey } from './readMergeKey';

/**
 * Compare two merge keys: the declaration paths first, then the item positions, each lexicographically with a
 * prefix first.
 * @param left - A key from `readMergeKey`.
 * @param right - A key from `readMergeKey`.
 * @returns Negative when `left` merges first, positive when `right` does, 0 when neither does. Allocates nothing.
 */
export function compareMergeKeys(left: MergeKey, right: MergeKey): number {
  return compareNumberLists(left[0], right[0]) || compareNumberLists(left[1], right[1]);
}
