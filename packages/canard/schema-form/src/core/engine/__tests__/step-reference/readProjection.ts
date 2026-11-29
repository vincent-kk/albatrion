import type { Projection } from './project';
import { readFormOutput } from './readFormOutput';
import type { Value } from './types';

/**
 * Resolve a rule's read in the published output.
 * @param projection - Solved field and output readings.
 * @param path - Canonical absolute pointer.
 * @returns The projected value supplied to a condition, formula or handler.
 */
export function readProjection(projection: Projection, path: string): Value {
  return readFormOutput(projection.readings.get('')?.output, path);
}
