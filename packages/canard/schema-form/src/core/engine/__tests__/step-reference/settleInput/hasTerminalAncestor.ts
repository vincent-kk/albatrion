import { templateAtPath } from '../templateAtPath';
import type { Reading, Template } from '../types';

/**
 * Identify a caller address that descends into an opaque terminal value.
 * @param root - Compiled structure.
 * @param path - Canonical address requested by the caller.
 * @param readings - Current selections at shared addresses.
 * @returns Whether an ancestor owns its full value.
 */
export function hasTerminalAncestor(
  root: Template,
  path: string,
  readings: ReadonlyMap<string, Reading>,
): boolean {
  while (path !== '') {
    path = path.slice(0, path.lastIndexOf('/'));
    const reading = readings.get(path);
    if (reading?.isLive) {
      if (reading.strategy === 'terminal') return true;
      continue;
    }
    if (reading?.keptStrategy) {
      if (reading.keptStrategy === 'terminal') return true;
      continue;
    }
    const ancestor = templateAtPath(root, path, readings);
    if (ancestor?.isTerminal) return true;
  }
  return false;
}
