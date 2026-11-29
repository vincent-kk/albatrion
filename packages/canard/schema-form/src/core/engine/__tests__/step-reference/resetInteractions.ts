import type { Projection } from './project';
import { readAddress } from './readAddress';
import { readProjection } from './readProjection';
import type { DeclarationFailure, Field, Reading, State } from './types';

/** Record evaluations from the commit alongside earlier declaration effects. */
interface Diagnostics {
  /** Retain the thrown error with the authored occurrence. */
  recordFailure: (failure: DeclarationFailure) => void;
  /** Clear an earlier report for that occurrence. */
  clearFailure: (instance: number, schemaPath: string) => void;
}

/**
 * Evaluate attached interaction controls against the final commit and rebase their edges.
 * @param fields - Final storage occurrences.
 * @param projection - Committed values and selected declarations.
 * @param state - State with the operation-owned rule memory and context.
 * @param before - Prior liveness keyed by instance.
 * @param diagnostics - Operation-local declaration reports.
 * @param loadCovers - Load scope for this commit, if any.
 * @returns Instances whose interaction flags are cleared by this commit.
 */
export function resetInteractions(
  fields: readonly Field[],
  projection: Projection,
  state: State,
  before: ReadonlyMap<number, Reading>,
  diagnostics: Diagnostics,
  loadCovers?: (path: string) => boolean,
): number[] {
  const previous = state.memory.interactionPredicates;
  const next = new Map<number, Map<number, boolean>>();
  const resets: number[] = [];
  for (const { path, slot, template } of fields) {
    if (!projection.readings.get(path)?.isLive) continue;
    const rules = projection.selected.get(slot.id)?.interactionRules;
    if (!rules?.length) continue;
    const predicates = new Map<number, boolean>();
    const isLoading = loadCovers?.(path) === true;
    let shouldReset = false;
    for (const { order, expression } of rules) {
      const inputs = expression.paths.map((dependency) => {
        const address = readAddress(path, dependency);
        return address === '@'
          ? state.context
          : readProjection(projection, address);
      });
      const schemaPath = expression.schemaPath ?? template.schemaPath;
      const last = isLoading
        ? undefined
        : previous?.get(slot.instance)?.get(order);
      let current: boolean;
      try {
        current = Boolean(expression.run(inputs));
        diagnostics.clearFailure(slot.instance, schemaPath);
      } catch (cause) {
        diagnostics.recordFailure({
          kind: 'resetInteraction',
          path,
          instance: slot.instance,
          declaration: order,
          schemaPath,
          cause,
        });
        if (last !== undefined) predicates.set(order, last);
        continue;
      }
      predicates.set(order, current);
      shouldReset ||=
        current &&
        (isLoading || !before.get(slot.instance)?.isLive || last === false);
    }
    if (shouldReset) resets.push(slot.instance);
    next.set(slot.instance, predicates);
  }
  if (next.size > 0) state.memory.interactionPredicates = next;
  else delete state.memory.interactionPredicates;
  return resets;
}
