import { compareNumberLists } from '../compute/compareNumberLists';
import type { ReferenceSettingPriority } from './referenceSettingPriority';

/**
 * Compare two suppliers of one plain setting: by aligned rank, then by the outermost differing hop count.
 * @param left - Rank and hops of a supplier.
 * @param right - Rank and hops of another supplier of the same field.
 * @returns Negative when `right` wins, positive when `left` does, 0 when neither goes before the other.
 */
export function compareReferenceSettings(
  left: Omit<ReferenceSettingPriority, 'holder'>,
  right: Omit<ReferenceSettingPriority, 'holder'>,
): number {
  return (
    compareNumberLists(left.rank, right.rank) ||
    compareNumberLists(right.referenceDepths, left.referenceDepths)
  );
}
