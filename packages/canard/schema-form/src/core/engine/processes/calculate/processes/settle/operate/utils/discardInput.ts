import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { rollback } from '../../utils/journal/rollback';
import type { InputEntry } from '../types/inputEntry';
import { createSettlementWork } from './createSettlementWork';

/**
 * Undo an input that could not settle: the form holds again what it held when the input began, and the next input
 * starts from there. A form whose first input failed is dropped, so the next input is its first.
 * The operation and revision counters stay advanced: a stamp the journal does not cover names the discarded operation,
 * and no later operation may take it for its own.
 * @param engineState - The engine state inside the failed input, before any of it was committed or published.
 * @param entry - What `captureInputEntry` took before the input.
 */
export function discardInput(
  engineState: EngineState,
  entry: InputEntry,
): void {
  engineState.context = entry.context;
  if (!entry.mounted) {
    engineState.state = undefined;
    return;
  }
  const state = engineState.state!;
  const { length, loadData, pending, liveCount } = entry.mounted;
  rollback(state, length);
  state.loadData = loadData;
  state.liveCount = liveCount;
  state.pending.clear();
  for (const id of pending) state.pending.add(id);
  // The next operation compares liveness with the restored form.
  state.baselineOp = state.operation + 1;
  state.flipped.length = 0;
  emptyWorkLists(state);
}

/** Give up what the failed settlement left unfinished. */
function emptyWorkLists(state: State): void {
  for (const cell of state.rebinds)
    if (cell < state.rebindLevel.length) state.rebindLevel[cell] = Infinity;
  for (const list of [state.rebinds, state.vacated, state.retiredNow])
    list.length = 0;
  state.clearing = false;
  state.work = createSettlementWork(state.rank);
}
