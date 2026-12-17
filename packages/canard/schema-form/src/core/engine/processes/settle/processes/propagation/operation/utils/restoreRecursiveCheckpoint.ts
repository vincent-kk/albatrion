import type { EngineState } from '../../../../structures/state/types/engineState';
import { rollback } from '../../utils/journal/rollback';
import { listPreviousSubtree } from '../../utils/lifetimes/listPreviousSubtree';
import { readRef } from '../../utils/lifetimes/readRef';

/**
 * Reopen caller-installed sources beneath a diagnostic layout before selecting the next target (MODEL 345).
 * Working lists and ref bindings end with their rows. Published lifetime refs retain their readings for departure.
 * @param state - The engine with a first-Solve checkpoint and its diagnostic readings still published.
 */
export function restoreRecursiveCheckpoint(state: EngineState): void {
  const form = state.form!;
  const { mark, length, arrays, flips } = form.firstSolveCheckpoint!;
  const refs = new Set(arrays.flatMap((id) => listPreviousSubtree(state, readRef(state, form, id), [])));
  for (const [id, value] of form.diagnosticOutputs ?? []) form.solved[id] = value;
  for (const id of form.flipped.slice(flips)) form.baseFlipAt[id] = form.baselineOp - 1;
  form.flipped.length = flips;
  rollback(form, mark, length);
  state.refOf.slice(length).forEach((ref) => { state.idOf[ref] = -1; });
  state.refOf.length = Math.min(state.refOf.length, length);
  state.refGen.length = Math.min(state.refGen.length, length);
  for (const list of [form.pending, form.rebinds]) {
    let kept = 0;
    for (const id of list) if (id < length) list[kept++] = id;
    list.length = kept;
  }
  form.lastNotify = form.lastNotify.filter((id) => id < length);
  form.committedFlips = form.committedFlips?.filter((id) => id < length);
  for (const [id] of form.diagnosticOutputs ?? []) {
    if (id >= length) form.diagnosticOutputs!.delete(id);
    else form.diagnosticOutputs!.set(id, form.solved[id]);
  }
  for (const ref of refs) {
    const id = state.idOf[ref];
    if (id >= 0 && !form.live[id]) state.refGen[id] = -1;
  }
  form.restoredArrays = arrays.filter((id) => id < length && form.live[id]);
  form.firstSolveCheckpoint = undefined;
}
