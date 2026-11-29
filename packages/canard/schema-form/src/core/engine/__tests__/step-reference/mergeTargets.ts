import { append } from './append';
import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Identify the whole replacements inside a partial object write.
 * @param path - Pointer at which the merge starts.
 * @param patch - Caller patch, with objects traversed and arrays replaced.
 * @returns Replacement paths for staleness and working-output comparison.
 */
export function mergeTargets(path: string, patch: Value): string[] {
  if (!isRecord(patch)) return [path];
  return Object.entries(patch).flatMap(([key, value]) =>
    mergeTargets(append(path, key), value),
  );
}
