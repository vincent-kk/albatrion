import type { InstanceId } from '../../../../types/address';
import type { BorrowedRunReading } from '../BorrowedRunReading';
import type { FieldReading } from '../../../../types/solvedState';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { CheckpointReadings } from '../CheckpointReadings';
import { readPublicationInterval } from './readPublicationInterval';

/**
 * Bind forwarded type winners without retaining the preceding solved view.
 * A borrowed run can hold occurrences that are not live, so a preorder position is not a live rank:
 * the lifetime is the one the path channel recorded at that same preorder position.
 * @param types - Current ordered load type directory
 * @param runs - Forwarded preorder coordinates
 * @param fields - Selected row lookup for borrowed lifetimes
 * @param paths - Current path directory, holding the lifetime of every visited and forwarded occurrence
 * @returns Nothing. Every observed winner shares its version's actual field types.
 */
export function bindBorrowedLoadTypes(
  types: PreorderContributors<FieldReading['types']>,
  runs: readonly BorrowedRunReading[],
  fields: CheckpointReadings,
  paths: PreorderContributors<InstanceId>,
): void {
  types.bindValues((claim) => {
    const { value, key } = claim;
    const position = types.readPosition(claim);
    if (position === undefined || !readPublicationInterval(runs, position)) return value;
    const instance: InstanceId | undefined = paths.readRange(position, position + 1).next().value?.[1];
    const row = instance === undefined ? undefined : fields.readOccurrence(instance);
    return row?.reading?.context.dataPath === key ? row.nativeTypes ?? value : value;
  });
}
