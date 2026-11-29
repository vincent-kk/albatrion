import type { Influence } from '../traceTypes';
import { overlaps } from './overlaps';

/**
 * Follow actual gate, formula and injection dependencies from a candidate cause.
 * @param source - Path of the effect proposing an explanation.
 * @param target - Path whose output differs.
 * @param edges - Read and write relations from the relevant replay traces.
 * @returns Whether that effect reaches the changed subtree.
 */
export function reaches(
  source: string,
  target: string,
  edges: readonly Influence[],
): boolean {
  const reached = new Set([source]);
  for (const next of reached) {
    if (overlaps(next, target)) return true;
    for (const { from, to } of edges) if (overlaps(next, from)) reached.add(to);
  }
  return false;
}
