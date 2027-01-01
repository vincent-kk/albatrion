import type { EngineState } from '../../../../structures/state/types/engineState';
import { noteStaleOccurrence } from '../../utils/snapshot/noteStaleOccurrence';
import { advanceSnapshot } from '../../utils/snapshot/advanceSnapshot';
import { rollback } from '../../utils/journal/rollback';
import { setGiven } from '../../utils/install/setGiven';
import type { InputEntry } from '../types/inputEntry';
import { dropForm } from './discardInput/dropForm';
import { releaseEnded } from './releaseEnded';

/**
 * Undo an input that failed: the form holds again what it held when the input began, and the next input starts from
 * there. A form whose first input failed is dropped with its lifetimes, so the next input is its first. An operation
 * that is closed already (`commit`) stays, and what its ended rows had goes, as it does without the failure.
 * The operation, revision, observation and container revision counters stay advanced: a stamp the journal does not cover
 * names the discarded operation, and no later operation may take it for its own. What the input noted for itself stays:
 * the undo reads it, and `closeInput` gives it up.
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
  if (hasBegun && state.baselineOp > state.operation) return releaseEnded(state);
  engineState.context = context;
  state.loadData = state.snapshot.loadData = mounted.loadData;
  setGiven(state, mounted.hasReceivedData);
  if (!hasBegun) return;
  // Before the columns are cut. A container without its own copy is built in full when it is repaired next.
  for (const column of ['twin', 'solvedTwin'] as const)
    for (const id of state.repairedTwins[column]) state[column][id] = null;
  for (const id of state.repairedTwins.twin) state.twinEnd[id] = undefined;
  rollback(state, mounted.length);
  state.liveCount = mounted.liveCount;
  state.pendingRules.clear();
  for (const id of mounted.pendingRules) state.pendingRules.add(id);
  // The next operation compares liveness with the restored form.
  state.baselineOp = state.operation + 1;
  // A stopped input may leave the first layout on the snapshot.
  for (const id of state.work.coveredEntries.keys())
    noteStaleOccurrence(state, id, 'every');
  advanceSnapshot(state);
}
