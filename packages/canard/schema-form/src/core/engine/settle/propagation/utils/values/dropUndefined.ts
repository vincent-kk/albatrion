import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Take a plain-object patch over an absent or non-object base (MODEL 278): its keys without those supplied as
 * `undefined`, nested records included.
 * @param v - A plain object patch.
 * @returns A new object holding only the defined keys.
 */
export function dropUndefined(
  v: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) {
    const item = v[k];
    if (item !== undefined) setOwnKey(out, k, isRecord(item) ? dropUndefined(item) : item);
  }
  return out;
}
