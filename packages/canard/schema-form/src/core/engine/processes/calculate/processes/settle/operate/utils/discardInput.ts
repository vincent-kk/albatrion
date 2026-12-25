import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { rollback } from '../../utils/journal/rollback';
import type { InputEntry } from '../types/inputEntry';
import { createSettlementWork } from './createSettlementWork';

/**
 * Undo an input that failed: the form holds again what it held when the input began, and the next input starts from
 * there. A form whose first input failed is dropped with its lifetimes, so the next input is its first. An operation
 * that is closed already (`commit`) stays.
 * The operation, revision, observation and container revision counters stay advanced: a stamp the journal does not cover
 * names the discarded operation, and no later operation may take it for its own.
 * @param engineState - The engine state inside the failed input, before any of it was published.
 * @param entry - What `captureInputEntry` took before the input.
 */
export function discardInput(
  engineState: EngineState,
  entry: InputEntry,
): void {
  const { mounted, context } = entry;
  if (!mounted) return dropForm(engineState, context);
  const state = engineState.state!;
  const hasBegun = state.operation !== mounted.operation;
  if (hasBegun && state.baselineOp > state.operation) return;
  engineState.context = context;
  state.loadData = mounted.loadData;
  if (!hasBegun) return;
  dropRebuilds(state);
  rollback(state, mounted.length);
  state.liveCount = mounted.liveCount;
  state.pending.clear();
  for (const id of mounted.pending) state.pending.add(id);
  // The next operation compares liveness with the restored form.
  state.baselineOp = state.operation + 1;
  state.flipped.length = 0;
  emptyWorkLists(state);
}

/** Give up a form that never settled, and the lifetimes it admitted. */
function dropForm(engineState: EngineState, context: unknown): void {
  engineState.context = context;
  engineState.state = undefined;
  const { idOf, readings, sourcePairs, assembled, staleSources } = engineState;
  for (const held of [idOf, readings, sourcePairs, assembled, staleSources])
    held.clear();
  engineState.refOf.length = engineState.refGen.length = 0;
  engineState.nextRef = engineState.compiled.fields.length;
}

/** Give up the outputs a commit was rebuilding. The next commit builds a container without a twin in full. */
function dropRebuilds(state: State): void {
  for (const bucket of state.buckets) if (bucket) bucket.length = 0;
  state.builtAt.forEach((operation, id) => {
    if (operation !== state.operation) return;
    state.twin[id] = null;
    state.childOccurrences[id].length = 0;
  });
}

/** Give up what the failed settlement left unfinished. */
function emptyWorkLists(state: State): void {
  for (const cell of state.rebinds)
    if (cell < state.rebindLevel.length) state.rebindLevel[cell] = Infinity;
  for (const list of [state.rebinds, state.retiredNow]) list.length = 0;
  state.work = createSettlementWork(state.rank);
}
