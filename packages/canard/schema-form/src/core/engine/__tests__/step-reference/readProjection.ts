import type { Projection } from './project';
import { readFormOutput } from './readFormOutput';
import type { Value } from './types';

/**
 * Resolve a form read, including explicit source-less tuple views.
 * @param projection - Solved output and its virtual addresses.
 * @param path - Canonical absolute pointer.
 * @returns The projected value supplied to a condition, formula or handler.
 */
export function readProjection(projection: Projection, path: string): Value {
  for (const virtual of projection.virtualPaths)
    if (virtual === path || path.startsWith(virtual + '/'))
      return readFormOutput(
        projection.readings.get(virtual)?.value,
        path.slice(virtual.length),
      );
  return readFormOutput(projection.readings.get('')?.output, path);
}
