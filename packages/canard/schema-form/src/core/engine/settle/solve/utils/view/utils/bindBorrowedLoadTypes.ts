import type { BorrowedRunReading } from '../BorrowedRunReading';
import type { FieldReading } from '../../../../types/solvedState';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { CheckpointReadings } from '../CheckpointReadings';
import type { PublicationOrder } from '../../projection/candidate/rows/PublicationOrder';
import { readPublicationInterval } from './readPublicationInterval';

/**
 * Bind forwarded type winners without retaining the preceding solved view.
 * @param types - Current ordered load type directory
 * @param runs - Forwarded preorder coordinates
 * @param fields - Selected row lookup for borrowed lifetimes
 * @param order - Current live publication coordinates
 * @returns Nothing. Every observed winner shares its version's actual field types.
 */
export function bindBorrowedLoadTypes(
  types: PreorderContributors<FieldReading['types']>,
  runs: readonly (BorrowedRunReading & { readonly live: number })[],
  fields: CheckpointReadings,
  order: PublicationOrder,
): void {
  types.bindValues(({ ordinal, value, key }) => {
    const position = Number(ordinal);
    const run = readPublicationInterval(runs, position);
    if (!run) return value;
    const instance = order.read(run.live + position - run.from);
    const row = instance === undefined ? undefined : fields.readOccurrence(instance);
    return row?.reading?.context.dataPath === key ? row.nativeTypes ?? value : value;
  });
}
