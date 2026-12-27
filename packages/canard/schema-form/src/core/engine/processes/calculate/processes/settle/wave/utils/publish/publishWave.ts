import type { State } from '../../../../../structures/state/types/state';
import { flushRebinds } from '../../../utils/positions/flushRebinds';
import { advanceSnapshot } from '../../../utils/snapshot/advanceSnapshot';
import { enqueueChangedReaders } from '../snapshot/enqueueChangedReaders';
import { restoreSnapshot } from '../snapshot/restoreSnapshot';
import { drainOutputs } from './drainOutputs';
import { publishOutput } from './publishOutput';
import { settleCell } from './settleCell';

/**
 * Publish what expressions read besides single fields: the output of every changed container some expression reads,
 * deepest first, then the value at every changed position.
 * @param state - The state; empties `publishQueue`, `cellQueue` and `newlyRead` and queues the readers of what changed.
 */
export function publishWave(state: State): void {
  flushRebinds(state);
  const { publishQueue, cellQueue, newlyRead } = state.work;
  if (publishQueue.size > 0) {
    drainOutputs(state, publishQueue, (id) => publishOutput(state, id));
    publishQueue.clear();
  }
  // The conditions of a first step read the snapshot with the first layout on it, the formulas the published values below.
  enqueueChangedReaders(state, state.work.coveredEntries.keys());
  restoreSnapshot(state);
  enqueueChangedReaders(state, state.staleOccurrences.keys());
  for (const cell of cellQueue) settleCell(state, cell);
  cellQueue.clear();
  newlyRead.length = 0;
  advanceSnapshot(state);
}
