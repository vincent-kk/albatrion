import { listFields } from '../listFields';
import type { Projection } from '../project';
import { resetInteractions } from '../resetInteractions';
import type { Reading, Result, Template } from '../types';
import type { createFailureTracker } from './createFailureTracker';

/**
 * Publish only the interaction effects of the chosen commit.
 * @param template - Form schema.
 * @param result - Chosen stored and solved state.
 * @param projection - Selected runtime rules of that Solve.
 * @param start - Prior liveness indexed by lifetime.
 * @param diagnostics - Collector shared by Solve, reactions, and commit.
 * @param loadCovers - Load scope if one is being committed.
 * @returns The commit with any interaction clears for the edge.
 */
export function finishInteractionCommit(
  template: Template,
  result: Result,
  projection: Projection,
  start: ReadonlyMap<number, Reading>,
  diagnostics: ReturnType<typeof createFailureTracker>,
  loadCovers?: (path: string) => boolean,
): Result {
  const interactionResets = resetInteractions(
    listFields(template, result.state.sources),
    projection,
    result.state,
    start,
    diagnostics,
    loadCovers,
  );
  return {
    ...result,
    ...diagnostics.reports(),
    ...(interactionResets.length ? { interactionResets } : {}),
  };
}
