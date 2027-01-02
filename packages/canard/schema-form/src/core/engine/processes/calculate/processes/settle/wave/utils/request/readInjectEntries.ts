import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

/** A valid authored entry. */
interface InjectEntry {
  /** Authored path relative to the handler field or absolute to the form. */
  readonly pointer: string;
  /** Authored value proposed at the destination, or absent for no write. */
  readonly value: unknown;
}

/**
 * Read path/value entries from one handler return.
 * @param returned - Untyped authored return, including null and undefined for no entries.
 * @returns Valid entries in their original order.
 */
export function readInjectEntries(returned: unknown): readonly InjectEntry[] {
  if (returned === null || typeof returned !== 'object') return EMPTY_ARRAY;
  return isArray(returned)
    ? returned.flatMap((row) =>
        isArray(row) && typeof row[0] === 'string'
          ? [{ pointer: row[0], value: row[1] }]
          : [],
      )
    : Object.entries(returned).map(([pointer, value]) => ({
        pointer,
        value,
      }));
}
