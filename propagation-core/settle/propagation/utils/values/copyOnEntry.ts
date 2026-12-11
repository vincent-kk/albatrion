import { CYCLIC } from '../../constants/cyclic';

/**
 * Copy a caller's value on entry in one pass (MODEL 63, 65): recognized keys of arrays and plain objects, each own
 * key read once (a getter runs once), other values by reference.
 * @param v - Any value supplied by the caller.
 * @param path - The recognized containers currently being copied, outermost first; pass a fresh `[]` at the top.
 *   It is used to detect a container that is its own ancestor and is left empty on a normal return.
 * @returns The copy, or the CYCLIC marker when a recognized container is its own ancestor.
 */
export function copyOnEntry(v: unknown, path: object[]): unknown {
  if (v === null || typeof v !== 'object') return v;
  const isArray = Array.isArray(v);
  if (!isArray) {
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return v;
  }
  if (path.includes(v)) return CYCLIC;
  path.push(v);
  let out: unknown;
  if (isArray) {
    const list = v as unknown[];
    const copy = new Array(list.length);
    // MODEL 63: an array's recognized keys are its own indices; a hole (an index it does not own, also one an
    // inherited getter would answer) is absent and is not read.
    for (let i = 0; i < list.length; i++) {
      const item = Object.prototype.hasOwnProperty.call(list, i)
        ? copyOnEntry(list[i], path)
        : undefined;
      if (item === CYCLIC) return CYCLIC;
      copy[i] = item;
    }
    out = copy;
  } else {
    const copy: Record<string, unknown> = {};
    for (const k of Object.keys(v as object)) {
      const read = (v as any)[k];
      if (read === undefined) continue;
      const item = copyOnEntry(read, path);
      if (item === CYCLIC) return CYCLIC;
      copy[k] = item;
    }
    out = copy;
  }
  path.pop();
  return out;
}
