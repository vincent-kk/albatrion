import { hasSeveralPlaces } from '../../../../structures/contract/utils/kinds/hasSeveralPlaces';
import { readRow } from '../../../../structures/contract/utils/rows/readRow';
import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';

/**
 * Give the lifetime of a node to another of its places. A node of several kinds has a place for each (`listNodeKinds`), and its value turns
 * from one into another while the node, and what a consumer holds of it, goes on. A field without children goes on while its node type stays
 * the same. The form itself goes on whatever its types become, because no other node can take its place.
 * @param engineState - The refs and readings of the last outcome; the ref names the new place.
 * @param state - The committed state; stamps `itemsAt`, because the new place has other children.
 * @param id - A place whose liveness changed.
 */
export function passLifetimeOn(engineState: EngineState, state: State, id: number): void {
  const { readings, refOf, refGen, idOf } = engineState;
  if (state.live[id] || refGen[id] !== state.generation[id]) return;
  const { twinsBefore, twinsAfter } = state.template[id];
  const localIndex = state.local[id];
  if (!twinsBefore[localIndex] && !twinsAfter[localIndex]) return;
  const next = findLiveTwin(state, id);
  if (next < 0 || refGen[next] === state.generation[next]) return;
  const ref = refOf[id];
  const reading = readings.get(ref);
  const selection = readSelection(state, next);
  if (state.parent[id] >= 0) {
    if (!reading || !selection) return;
    // No node has two places for values without children. What tells whether the field goes on between two is the type that it shows.
    const goesOn =
      state.kind[id] === LEAF && state.kind[next] === LEAF
        ? readRow(reading).kind === readRow(selection).kind
        : selection.edge === reading.edge && hasSeveralPlaces(reading.edge.shape.kinds);
    if (!goesOn) return;
  }
  refOf[next] = ref;
  refGen[next] = state.generation[next];
  idOf.set(ref, next);
  refGen[id] = -1;
  state.itemsAt[next] = state.operation;
}
