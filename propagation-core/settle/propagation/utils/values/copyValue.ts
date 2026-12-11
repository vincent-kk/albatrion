/**
 * Copy a value already known to be acyclic (MODEL line 63): recognized keys of arrays and plain objects, other
 * values by reference; object keys holding `undefined` are dropped.
 * @param v - Any acyclic value, such as one already copied on entry or read from the form's own columns.
 * @returns The copy.
 */
export function copyValue(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copyValue);
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v))
    if ((v as any)[k] !== undefined) out[k] = copyValue((v as any)[k]);
  return out;
}
