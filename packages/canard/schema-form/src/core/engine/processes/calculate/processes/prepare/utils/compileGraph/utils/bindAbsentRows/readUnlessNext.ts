import { isArray } from '@winglet/common-utils/filter';

import type { ReadFact } from './types/rowReader';

/** What an argument gives while it names the row that is not there. */
export const NEXT_ROW = Symbol('next row');

/**
 * Read an argument that names a place of the list of a repeated row. It asks the row itself while the next row would stand there.
 * @param read - Reads the argument.
 * @param readList - Reads the list.
 * @param place - The place it names.
 * @param readTupleEnd - Tells how many places the tuple has now. A repeated row stands behind them.
 */
export const readUnlessNext =
  (
    read: ReadFact,
    readList: ReadFact,
    place: number,
    readTupleEnd: (facts: readonly unknown[]) => number,
  ): ReadFact =>
  (facts) => {
    const rows = readList(facts);
    const next = Math.max(
      isArray(rows) ? rows.length : 0,
      readTupleEnd(facts),
    );
    return next === place ? NEXT_ROW : read(facts);
  };
