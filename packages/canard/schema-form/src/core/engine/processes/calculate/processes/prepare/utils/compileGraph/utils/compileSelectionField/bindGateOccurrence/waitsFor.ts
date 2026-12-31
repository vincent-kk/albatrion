import type { CompileUnit, WayStep } from '../../../../../types/compileUnit';

/**
 * Tell whether one of some conditions is decided after another one, by the ways to them that are known so far. It follows
 * what each condition needs on any way, so many ways through the same conditions cost no more than one.
 * @param unit - The unit of the conditions.
 * @param steps - The conditions a new way passes.
 * @param sought - The occurrence of the condition the way leads to.
 */
export function waitsFor(
  { gateWays, graph }: CompileUnit,
  steps: readonly WayStep[],
  sought: number,
): boolean {
  const reached = new Set(steps.map(({ neededCoordinate }) => neededCoordinate.occurrence));
  // The set grows while it is read: a condition reached leads to those it needs.
  for (const occurrence of reached) {
    if (occurrence === sought) return true;
    for (const needed of gateWays!.get(occurrence)?.neededOccurrences ?? [])
      reached.add(needed);
    for (const needed of graph.joinedGates?.get(occurrence)?.flat() ?? [])
      reached.add(needed.occurrence);
  }
  return false;
}
