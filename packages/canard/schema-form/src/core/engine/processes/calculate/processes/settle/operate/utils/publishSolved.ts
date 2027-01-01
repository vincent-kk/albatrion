import { ARRAY, OBJECT, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { readGroupValue } from '../../../../structures/state/utils/readings/readGroupValue';
import { exposeOutput } from '../../utils/outputs/exposeOutput';
import { repairOutput } from '../../utils/outputs/repairOutput';
import { copyOccurrence } from '../../utils/snapshot/copyOccurrence';

/**
 * Publish the whole solved state after a form's first operation. Nothing is live or published before it, so every live field arrives,
 * and the commit, which rebuilds only what changed, leaves a container whose
 * source the operation left equal to the allocated one (an empty root array or object) unbuilt. Every live container
 * the commit of this operation did not build (`builtAt` is not the operation's stamp) has its output built, children first (a container that keeps a twin builds it in full and publishes a copy), every leaf
 * publishes its solved value, and a live virtual group its group value.
 * @param state - The state after its first operation's commit; sets `twin` and `solved` of the containers it builds and
 *   every `published`.
 */
export function publishSolved(state: State) {
  for (let id = 0; id < state.stored.length; id++)
    if (state.kind[id] !== OBJECT && state.kind[id] !== ARRAY)
      state.published[id] = state.solved[id];
  for (let id = state.stored.length - 1; id >= 0; id--)
    if ((state.kind[id] === OBJECT || state.kind[id] === ARRAY) && state.live[id] && state.builtAt[id] !== state.operation) {
      repairOutput(state, id, null, 'twin');
      state.published[id] = exposeOutput(state, id, 'twin');
      state.solved[id] = state.published[id];
      copyOccurrence(state, id);
    }
  for (let id = 0; id < state.stored.length; id++)
    if (state.kind[id] === VIRTUAL && state.live[id])
      state.published[id] = readGroupValue(state, id);
}
