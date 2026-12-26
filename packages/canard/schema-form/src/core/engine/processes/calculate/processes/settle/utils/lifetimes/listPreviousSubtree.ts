import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * List a lifetime and every lifetime below it as the last boundary's readings show them, in previous-layout preorder,
 * parent before child (the order `departures` promises).
 * @param engineState - The engine state; reads the readings of the last boundary.
 * @param ref - A lifetime that had a reading at the last boundary, or -1 (`readRef` of an occurrence that held no
 * lifetime then, as every field before a form's first operation): no previous lifetime, so nothing is listed (on
 * the first operation every live field arrives, none departs or moves).
 * @param refs - Gains the lifetimes.
 * @returns `refs`.
 */
export function listPreviousSubtree(engineState: EngineState, ref: number, refs: number[]): number[] {
  if (ref < 0) return refs;
  refs.push(ref);
  for (const child of engineState.readings.get(ref)?.childRefs ?? []) listPreviousSubtree(engineState, child, refs);
  return refs;
}
