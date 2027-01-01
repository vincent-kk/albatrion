import type { ReadFact } from './types/rowReader';

/** What an argument gives while it names the row that is not there. */
export const NEXT_ROW = Symbol('next row');

/**
 * Read an argument that names a place of the list of a repeated row. It asks the row itself while the next row would stand there:
 * behind the last row the list has, and behind the tuple.
 * @param read - Reads the argument.
 * @param place - The place it names.
 * @param hasRow - Tells whether a row stands there already.
 * @param hasRowBefore - Tells whether one stands at the place before it; undefined for the first place.
 * @param readTupleEnd - Tells how many places the tuple has now. A repeated row stands behind them.
 */
export const readUnlessNext =
  (
    read: ReadFact,
    place: number,
    hasRow: ReadFact,
    hasRowBefore: ReadFact | undefined,
    readTupleEnd: (facts: readonly unknown[]) => number,
  ): ReadFact =>
  (facts) => {
    const end = readTupleEnd(facts);
    if (hasRow(facts) || end > place) return read(facts);
    const isNext =
      end === place || !hasRowBefore || hasRowBefore(facts) === true;
    return isNext ? NEXT_ROW : read(facts);
  };
