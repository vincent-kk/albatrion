import { LEAF, SELECTION } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';
import { enqueue } from '../queue/enqueue';

/**
 * Mark every derived occurrence of a new instance stale and queue it, so each formula, flag and gate evaluates in
 * the next propagation.
 *
 * @param state - the mounted form; reads load state, writes `initialHeld` and `forcedAt` and enqueues occurrences.
 * @param graph - the template the instance was made from.
 * @param map - the instance's map from template local index to occurrence id, as returned by `instantiate`.
 */
export function activate(state: State, graph: Graph, map: number[]) {
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++) {
    if (!graph.formula[templateOccurrence] && graph.kind[templateOccurrence] !== SELECTION) continue;
    const id = map[templateOccurrence];
    if (
      state.loading &&
      !state.injections?.writeAncestry &&
      graph.kind[templateOccurrence] === LEAF &&
      state.readAccepted[id](state, id, state.stored[state.slot[id]]) !== undefined
    )
      state.initialHeld[id] = true;
    state.forcedAt[id] = state.revision;
    enqueue(state, id);
  }
}
