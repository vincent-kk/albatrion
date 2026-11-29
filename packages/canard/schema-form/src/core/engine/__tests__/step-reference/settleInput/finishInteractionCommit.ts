import { listFields } from '../listFields';
import type { Projection } from '../project';
import { resetInteractions } from '../resetInteractions';
import type { Reading, Result, Template } from '../types';

/**
 * Publish only the interaction effects of the chosen commit.
 * @param template - Form schema.
 * @param result - Chosen stored and solved state.
 * @param projection - Selected runtime rules of that Solve.
 * @param start - Prior liveness indexed by lifetime.
 * @param loadCovers - Load scope if one is being committed.
 * @returns The commit with any interaction clears for the edge.
 */
export function finishInteractionCommit(
  template: Template,
  result: Result,
  projection: Projection,
  start: ReadonlyMap<number, Reading>,
  loadCovers?: (path: string) => boolean,
): Result {
  const interactionResets = resetInteractions(
    listFields(template, result.state.sources),
    projection,
    result.state,
    start,
    loadCovers,
  );
  return interactionResets.length ? { ...result, interactionResets } : result;
}
