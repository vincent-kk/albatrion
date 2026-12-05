import type { FieldReading } from '../../../../types/solvedState';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { BorrowedRunReading } from '../BorrowedRunReading';
import { readPublicationInterval } from './readPublicationInterval';

/**
 * Bind forwarded type winners without retaining the preceding solved view.
 * @param types - Current ordered load type directory
 * @param runs - Occurrence lookups for forwarded type coordinates
 * @returns Nothing. Every observed winner shares its version's actual field types.
 */
export function bindBorrowedLoadTypes(
  types: PreorderContributors<FieldReading['types']>,
  runs: readonly BorrowedRunReading[],
): void {
  const observed = new Map<number, FieldReading['types']>();
  types.bindValues(({ ordinal, value }) => {
    const position = Number(ordinal);
    const run = readPublicationInterval(runs, position);
    if (!run) return value;
    const known = observed.get(position);
    if (known) return known;
    const field = run.read(position);
    if (!field) throw new Error('Missing type occurrence in a certified view run');
    observed.set(position, field.types);
    return field.types;
  });
}
