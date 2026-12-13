import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Take a plain-object patch over an absent or non-object base (MODEL 278): its keys without those supplied as
 * `undefined`, nested records included.
 * @param record - A plain object patch.
 * @returns A new object holding only the defined keys.
 */
export function dropUndefined(
  record: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    const item = record[key];
    if (item !== undefined) setOwnKey(out, key, isRecord(item) ? dropUndefined(item) : item);
  }
  return out;
}
