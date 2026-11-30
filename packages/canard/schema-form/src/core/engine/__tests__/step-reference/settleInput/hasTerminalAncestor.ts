import { templateAtPath } from '../templateAtPath';
import type { Reading, Template } from '../types';

/**
 * Identify a caller address that descends into an opaque terminal value.
 * @param root - Compiled structure.
 * @param path - Canonical address requested by the caller.
 * @param readings - Current selections at shared addresses.
 * @returns Whether the nearest declared ancestor owns its full value.
 */
export function hasTerminalAncestor(
  root: Template,
  path: string,
  readings: ReadonlyMap<string, Reading>,
): boolean {
  while (path !== '') {
    path = path.slice(0, path.lastIndexOf('/'));
    const ancestor = templateAtPath(root, path, readings);
    if (ancestor) return ancestor.isTerminal === true;
  }
  return false;
}
