import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { hasArraysBelow } from '../../../utils/lifetimes/hasArraysBelow';
import { readRef } from '../../../utils/lifetimes/readRef';

/**
 * Mark the assembled sources an operation may have changed (`readAssembledSource`): every field whose published value
 * or stored source the operation changed and each of its ancestors, each once per operation; and make each ancestor
 * array a candidate, since an array with an item template shows its items' sources (MODEL 126, 401-402), so a change
 * below it changes its source even where its output is unchanged. A lifetime that began holds no assembled source yet,
 * and one that only moved keeps its own (its source and memory move with it, MODEL 86), so neither is a start. Nothing
 * is marked in a form whose compiled graph holds no array (a static mark). Cost: the changed fields plus one step per
 * ancestor first reached.
 * @param engineState - The engine state; gains stale refs in `staleSources`.
 * @param state - The core state after the operation.
 * @param changed - The fields whose reading may have changed; gains the ancestor arrays.
 */
export function markSourceAncestors(engineState: EngineState, state: State, changed: Set<number>): void {
  if (!hasArraysBelow(engineState, state, 0)) return;
  const seen = new Set<number>();
  for (const start of [...changed])
    for (let at = start; at >= 0 && !seen.has(at); at = state.parent[at]) {
      seen.add(at);
      const ref = readRef(engineState, state, at);
      if (ref >= 0 && engineState.assembled[ref] !== undefined) engineState.staleSources.add(ref);
      if (at !== start && state.kind[at] === ARRAY) changed.add(at);
    }
}
