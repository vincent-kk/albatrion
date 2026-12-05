import type { BorrowedRunReading } from '../BorrowedRunReading';
import type { FieldReading } from '../../../../types/solvedState';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { PublicationField } from '../../projection/publication/PublicationField';
import { readPublicationField } from '../../projection/publication/readPublicationField';
import { readPublicationInterval } from './readPublicationInterval';

/**
 * Bind forwarded type winners without retaining the preceding solved view.
 * @param types - Current ordered load type directory
 * @param runs - Forwarded preorder coordinates
 * @param captures - Detached selected types from native assembly
 * @returns Nothing. Every observed winner shares its version's actual field types.
 */
export function bindBorrowedLoadTypes(
  types: PreorderContributors<FieldReading['types']>,
  runs: readonly BorrowedRunReading[],
  captures: ReadonlyMap<string, PublicationField> | undefined,
): void {
  types.bindValues(({ ordinal, value, key }) => {
    const run = readPublicationInterval(runs, Number(ordinal));
    return run ? readPublicationField(captures, key)?.types ?? value : value;
  });
}
