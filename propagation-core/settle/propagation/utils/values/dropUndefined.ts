import { isRecord } from './isRecord';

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
  for (const k of Object.keys(v))
    if (v[k] !== undefined)
      out[k] = isRecord(v[k])
        ? dropUndefined(v[k] as Record<string, unknown>)
        : v[k];
  return out;
}
