import type { State } from '../../../../../structures/state/types/state';
import { flushRebinds } from '../../../utils/positions/flushRebinds';
import { drainOutputs } from './drainOutputs';
import { publishOutput } from './publishOutput';
import { settleCell } from './settleCell';

/**
 * Publish what expressions read besides single fields: the output of every changed container some expression reads,
 * deepest first, then the value at every changed position.
 * @param state - The state; empties `publishQueue` and `cellQueue` and queues the readers of what changed.
 */
export function publishWave(state: State): void {
  flushRebinds(state);
  const { publishQueue, cellQueue } = state.work;
  if (publishQueue.size > 0) {
    drainOutputs(state, publishQueue, (id) => publishOutput(state, id));
    publishQueue.clear();
  }
  if (cellQueue.size === 0) return;
  for (const cell of cellQueue) settleCell(state, cell);
  cellQueue.clear();
}
