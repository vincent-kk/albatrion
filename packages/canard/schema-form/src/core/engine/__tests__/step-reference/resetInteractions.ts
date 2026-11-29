import type { Projection } from './project';
import { readAddress } from './readAddress';
import { readProjection } from './readProjection';
import type { Field, Reading, State } from './types';

/**
 * Evaluate attached interaction controls against the final commit and rebase their edges.
 * @param fields - Final storage occurrences.
 * @param projection - Committed values and selected declarations.
 * @param state - State with the operation-owned rule memory and context.
 * @param before - Prior liveness keyed by instance.
 * @param loadCovers - Load scope for this commit, if any.
 * @returns Instances whose interaction flags are cleared by this commit.
 */
export function resetInteractions(
  fields: readonly Field[],
  projection: Projection,
  state: State,
  before: ReadonlyMap<number, Reading>,
  loadCovers?: (path: string) => boolean,
): number[] {
  const previous = state.memory.interactionPredicates;
  const next = new Map<number, Map<number, boolean>>();
  const resets: number[] = [];
  for (const { path, slot } of fields) {
    if (!projection.readings.get(path)?.isLive) continue;
    const rules = projection.selected.get(slot.id)?.interactionRules;
    if (!rules?.length) continue;
    const predicates = new Map<number, boolean>();
    let shouldReset = false;
    for (const { order, expression } of rules) {
      const inputs = expression.paths.map((dependency) => {
        const address = readAddress(path, dependency);
        return address === '@'
          ? state.context
          : readProjection(projection, address);
      });
      const current = Boolean(expression.run(inputs));
      predicates.set(order, current);
      shouldReset ||=
        current &&
        (loadCovers?.(path) === true ||
          !before.get(slot.instance)?.isLive ||
          previous?.get(slot.instance)?.get(order) === false);
    }
    if (shouldReset) resets.push(slot.instance);
    next.set(slot.instance, predicates);
  }
  if (next.size > 0) state.memory.interactionPredicates = next;
  else delete state.memory.interactionPredicates;
  return resets;
}
