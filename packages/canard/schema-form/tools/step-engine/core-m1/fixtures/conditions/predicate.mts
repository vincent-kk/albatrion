// Probe C item 3c: the host-supplied `if` predicate, one function for both arms. It evaluates `required` and, for each
// named present value, `const`, `enum`, `type`, `minimum` and `maximum`; any other keyword gives undefined (neither branch).
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const typeOk = (t: string, v: unknown) =>
  t === 'null' ? v === null : t === 'array' ? Array.isArray(v) : t === 'object' ? v !== null && typeof v === 'object' && !Array.isArray(v)
    : t === 'integer' ? Number.isInteger(v) : typeof v === t;
const check = (s: Record<string, unknown>, v: unknown): boolean | undefined => {
  for (const [k, w] of Object.entries(s)) {
    if (k === 'const') { if (!same(v, w)) return false; }
    else if (k === 'enum' && Array.isArray(w)) { if (!w.some((x) => same(v, x))) return false; }
    else if (k === 'type') { if (!(Array.isArray(w) ? w : [w]).some((t) => typeOk(t as string, v))) return false; }
    else if (k === 'minimum' && typeof w === 'number') { if (typeof v === 'number' && v < w) return false; }
    else if (k === 'maximum' && typeof w === 'number') { if (typeof v === 'number' && v > w) return false; }
    else return undefined;
  }
  return true;
};
export const predicate = (condition: Record<string, unknown>, value: unknown): boolean | undefined => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return true;
  const x = value as Record<string, unknown>;
  for (const [k, w] of Object.entries(condition)) {
    if (k === 'required' && Array.isArray(w)) { if (!w.every((n) => Object.prototype.hasOwnProperty.call(x, n))) return false; }
    else if (k === 'properties' && w && typeof w === 'object') {
      for (const [n, s] of Object.entries(w as Record<string, Record<string, unknown>>)) {
        if (!Object.prototype.hasOwnProperty.call(x, n)) continue;
        const r = check(s, x[n]);
        if (r !== true) return r;
      }
    } else return undefined;
  }
  return true;
};
/** The reference's ConditionProvider form of the same predicate. */
export const provider = (condition: unknown) =>
  condition !== null && typeof condition === 'object' && !Array.isArray(condition) ? (view: unknown) => predicate(condition as Record<string, unknown>, view) === true : undefined;
