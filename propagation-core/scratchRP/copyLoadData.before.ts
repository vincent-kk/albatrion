/**
 * Copy load data as the original the form keeps (MODEL 404: "The original remains the supplied load data"): plain
 * objects and arrays are copied, every own enumerable key kept, a key supplied as `undefined` included; any other
 * object is kept by reference.
 * @param v - The load data as the caller supplied it.
 * @returns The copy.
 */
export function copyLoadData(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((item) => copyLoadData(item));
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return v;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(v)) out[key] = copyLoadData(value);
  return out;
}
