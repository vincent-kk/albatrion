import type { State } from '../../../../../structures/state/types/state';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { setLeaf } from '../../cells/setLeaf';
import { enqueue } from '../../queue/enqueue';

/**
 * Update a leaf's read value after its liveness flipped (MODEL 123, `out(p)` is ⊥ when `p` is not live; MODEL 203, a
 * derived field is evaluated again): a departing leaf reads ⊥; an appearing derived leaf is forced and queued; any
 * other live leaf reads its stored source, and a derived one is queued.
 * @param state - The mounted state. Writes the leaf through `setLeaf`; stamps `forcedAt`; queues through `enqueue`.
 * @param id - The leaf's occurrence id.
 * @param on - The leaf's new liveness.
 * @param appears - Whether the leaf appears (`admitLive`).
 */
export function rereadLeaf(
  state: State,
  id: number,
  on: boolean,
  appears: boolean,
) {
  if (!on) return setLeaf(state, id, undefined);
  const graph = state.template[id];
  const local = state.local[id];
  if (graph.formula[local] && (!graph.selections?.has(local) || hasActiveFormula(state, id))) {
    if (appears) state.forcedAt[id] = state.revision;
    else setLeaf(state, id, state.readAccepted[id](state, id, state.stored[state.slot[id]]));
    enqueue(state, id);
  } else setLeaf(state, id, state.readAccepted[id](state, id, state.stored[state.slot[id]]));
}
