import { setDataProperty } from '@winglet/common-utils/object';

import { CYCLIC } from '../../constants/cyclic';
import { isContainer } from './isContainer';

/**
 * Copy a caller's value on entry in one pass (MODEL 63, 65): recognized keys of arrays and plain objects, each own
 * key read once (a getter runs once), other values by reference.
 * @param value - Any value supplied by the caller.
 * @param path - The recognized containers currently being copied, outermost first; pass a fresh `[]` at the top.
 *   It is used to detect a container that is its own ancestor and is left empty on a normal return.
 * @param keepUndefined - Preserve explicitly supplied undefined object keys for gated whole writes.
 * @returns The copy, or the CYCLIC marker when a recognized container is its own ancestor.
 */
export function copyOnEntry(value: unknown, path: object[], keepUndefined = false): unknown {
  if (!isContainer(value)) return value;
  if (path.includes(value)) return CYCLIC;
  path.push(value);
  let out: unknown;
  if (Array.isArray(value)) {
    const list: readonly unknown[] = value;
    const copy = new Array(list.length);
    // MODEL 63: an array's recognized keys are its own indices; a hole (an index it does not own, also one an
    // inherited getter would answer) is absent and is not read.
    for (let listIndex = 0; listIndex < list.length; listIndex++) {
      const item = Object.prototype.hasOwnProperty.call(list, listIndex)
        ? copyOnEntry(list[listIndex], path, keepUndefined)
        : undefined;
      if (item === CYCLIC) return CYCLIC;
      copy[listIndex] = item;
    }
    out = copy;
  } else {
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      const read = value[key];
      if (read === undefined && !keepUndefined) continue;
      const item = copyOnEntry(read, path, keepUndefined);
      if (item === CYCLIC) return CYCLIC;
      setDataProperty(copy, key, item);
    }
    out = copy;
  }
  path.pop();
  return out;
}
