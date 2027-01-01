import { hasSeveralPlaces } from '../../../../structures/contract/utils/kinds/hasSeveralPlaces';
import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';

/**
 * Give the lifetime of a node to another of its places. A node of several kinds has a place for each (`listNodeKinds`), and its value turns
 * from one into another while the node, and what a consumer holds of it, goes on. The form itself goes on whatever its types become, because
 * no other node can take its place.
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
  const edge = readings.get(ref)?.edge;
  // A node has one place for all its values without children, so another such place belongs to another node.
  const isOtherScalar = state.kind[id] === LEAF && state.kind[next] === LEAF;
  const isPlaceOfNode =
    edge !== undefined && !isOtherScalar && readSelection(state, next)?.edge === edge && hasSeveralPlaces(edge.shape.kinds);
  if (!isPlaceOfNode && state.parent[id] >= 0) return;
  refOf[next] = ref;
  refGen[next] = state.generation[next];
  idOf.set(ref, next);
  refGen[id] = -1;
  state.itemsAt[next] = state.operation;
}
