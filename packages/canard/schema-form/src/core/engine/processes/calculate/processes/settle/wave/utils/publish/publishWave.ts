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
 * @param state - The state; empties `publishQueue`, `changedPlaces`, `cellQueue` and `newlyReadContainers` and queues the readers of
 *   what changed.
 */
export function publishWave(state: State): void {
  flushRebinds(state);
  const { publishQueue, changedPlaces, cellQueue, newlyReadContainers } = state.work;
  if (publishQueue.size > 0) {
    drainOutputs(state, publishQueue, (id) => publishOutput(state, id));
    changedPlaces.clear();
  }
  // The conditions of a first step read the snapshot with the first layout on it, the formulas the published values below.
  enqueueChangedReaders(state, state.work.coveredEntries.keys());
  restoreSnapshot(state);
  enqueueChangedReaders(state, state.staleOccurrences.keys());
  if (cellQueue.size > 0) cellQueue.takeEach(state, settleCell, undefined);
  newlyReadContainers.clear();
  advanceSnapshot(state);
}
