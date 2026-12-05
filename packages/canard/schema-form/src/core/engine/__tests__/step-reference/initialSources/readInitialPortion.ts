import type { Value } from '../types';

/**
 * Read an initial portion whose supplied ancestors remain accepted.
 * @param read - Read one raw initial channel without type checks.
 * @param path - Address of the portion to read.
 * @param covers - Identify supplied subtrees of a scoped load.
 * @param accepts - Check a portion against the kinds at its address.
 * @returns The supplied portion before judging its own acceptance.
 */
export function readInitialPortion(
  read: (path: string) => Value,
  path: string,
  covers: (path: string) => boolean,
  accepts: (path: string, value: Value) => boolean,
): Value {
  for (let child = path; child !== ''; ) {
    child = child.slice(0, child.lastIndexOf('/'));
    if (!covers(child)) break;
    const ancestor = read(child);
    if (ancestor !== undefined && !accepts(child, ancestor)) return undefined;
  }
  return read(path);
}
