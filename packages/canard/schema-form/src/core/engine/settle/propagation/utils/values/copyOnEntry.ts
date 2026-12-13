import { CYCLIC } from '../../constants/cyclic';
import { isContainer } from './isContainer';
import { setOwnKey } from './setOwnKey';

/**
 * Copy a caller's value on entry in one pass (MODEL 63, 65): recognized keys of arrays and plain objects, each own
 * key read once (a getter runs once), other values by reference.
 * @param v - Any value supplied by the caller.
 * @param path - The recognized containers currently being copied, outermost first; pass a fresh `[]` at the top.
 *   It is used to detect a container that is its own ancestor and is left empty on a normal return.
 * @param keepUndefined - Preserve explicitly supplied undefined object keys for gated whole writes.
 * @returns The copy, or the CYCLIC marker when a recognized container is its own ancestor.
 */
export function copyOnEntry(v: unknown, path: object[], keepUndefined = false): unknown {
  if (!isContainer(v)) return v;
  if (path.includes(v)) return CYCLIC;
  path.push(v);
  let out: unknown;
  if (Array.isArray(v)) {
    const list: readonly unknown[] = v;
    const copy = new Array(list.length);
    // MODEL 63: an array's recognized keys are its own indices; a hole (an index it does not own, also one an
    // inherited getter would answer) is absent and is not read.
    for (let i = 0; i < list.length; i++) {
      const item = Object.prototype.hasOwnProperty.call(list, i)
        ? copyOnEntry(list[i], path, keepUndefined)
        : undefined;
      if (item === CYCLIC) return CYCLIC;
      copy[i] = item;
    }
    out = copy;
  } else {
    const copy: Record<string, unknown> = {};
    for (const k of Object.keys(v)) {
      const read = v[k];
      if (read === undefined && !keepUndefined) continue;
      const item = copyOnEntry(read, path, keepUndefined);
      if (item === CYCLIC) return CYCLIC;
      setOwnKey(copy, k, item);
    }
    out = copy;
  }
  path.pop();
  return out;
}
