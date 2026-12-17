import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

/** A valid authored entry retaining its position in the return. */
interface InjectEntry {
  /** Authored path relative to the handler field or absolute to the form. */
  readonly pointer: string;
  /** Authored value proposed at the destination, or absent for no write. */
  readonly value: unknown;
  /** Position before absent and malformed entries are removed. */
  readonly index: number;
}

/**
 * Read path/value entries from one handler return.
 * @param returned - Untyped authored return, including null and undefined for no entries.
 * @returns Valid entries with the original order and entry indices preserved.
 */
export function readInjectEntries(returned: unknown): readonly InjectEntry[] {
  if (returned === null || typeof returned !== 'object') return EMPTY_ARRAY;
  return isArray(returned)
    ? returned.flatMap((row, index) =>
        isArray(row) && typeof row[0] === 'string'
          ? [{ pointer: row[0], value: row[1], index }]
          : [],
      )
    : Object.entries(returned).map(([pointer, value], index) => ({
        pointer,
        value,
        index,
      }));
}
