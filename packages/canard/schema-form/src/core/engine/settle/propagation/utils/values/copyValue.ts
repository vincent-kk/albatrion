import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Copy a value already known to be acyclic (MODEL line 63): recognized keys of arrays and plain objects, other
 * values by reference; object keys holding `undefined` are dropped.
 * @param value - Any acyclic value, such as one already copied on entry or read from the form's own columns.
 * @returns The copy.
 */
export function copyValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(copyValue);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value))
    if (value[key] !== undefined) setOwnKey(out, key, copyValue(value[key]));
  return out;
}
