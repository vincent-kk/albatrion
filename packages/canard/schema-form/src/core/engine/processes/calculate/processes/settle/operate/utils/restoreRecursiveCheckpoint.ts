import type { EngineState } from '../../../../structures/state/types/engineState';
import { rollback } from '../../utils/journal/rollback';
import { listPreviousSubtree } from '../../utils/lifetimes/listPreviousSubtree';
import { readRef } from '../../utils/lifetimes/readRef';

/**
 * Reopen caller-installed sources beneath a diagnostic layout before selecting the next target (MODEL 345).
 * Working lists and ref bindings end with their rows. Published lifetime refs retain their readings for departure.
 * @param engineState - The engine with a first-Solve checkpoint and its diagnostic readings still published.
 */
export function restoreRecursiveCheckpoint(engineState: EngineState): void {
  const state = engineState.state!;
  const { mark, length, arrays, flips } = state.firstSolveCheckpoint!;
  const refs = new Set(arrays.flatMap((id) => listPreviousSubtree(engineState, readRef(engineState, state, id), [])));
  for (const [id, value] of state.diagnosticOutputs ?? []) state.solved[id] = value;
  for (const id of state.flipped.slice(flips)) state.baseFlipAt[id] = state.baselineOp - 1;
  state.flipped.length = flips;
  rollback(state, mark, length);
  engineState.refOf.slice(length).forEach((ref) => { engineState.idOf[ref] = -1; });
  engineState.refOf.length = Math.min(engineState.refOf.length, length);
  engineState.refGen.length = Math.min(engineState.refGen.length, length);
  for (const list of [state.pending, state.rebinds]) {
    let kept = 0;
    for (const id of list) if (id < length) list[kept++] = id;
    list.length = kept;
  }
  state.lastNotify = state.lastNotify.filter((id) => id < length);
  state.committedFlips = state.committedFlips?.filter((id) => id < length);
  for (const [id] of state.diagnosticOutputs ?? []) {
    if (id >= length) state.diagnosticOutputs!.delete(id);
    else state.diagnosticOutputs!.set(id, state.solved[id]);
  }
  for (const ref of refs) {
    const id = engineState.idOf[ref];
    if (id >= 0 && !state.live[id]) engineState.refGen[id] = -1;
  }
  state.restoredArrays = arrays.filter((id) => id < length && state.live[id]);
  state.firstSolveCheckpoint = undefined;
}
