import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Copy a value already known to be acyclic (MODEL line 63): recognized keys of arrays and plain objects, other
 * values by reference; object keys holding `undefined` are dropped.
 * @param v - Any acyclic value, such as one already copied on entry or read from the form's own columns.
 * @returns The copy.
 */
export function copyValue(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copyValue);
  if (!isRecord(v)) return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v))
    if (v[k] !== undefined) setOwnKey(out, k, copyValue(v[k]));
  return out;
}
