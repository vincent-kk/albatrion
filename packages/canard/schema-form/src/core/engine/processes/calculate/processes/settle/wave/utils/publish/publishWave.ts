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
  drainOutputs(state, state.work.publishQueue, (id) =>
    publishOutput(state, id),
  );
  state.work.publishQueue.clear();
  for (const cell of state.work.cellQueue) settleCell(state, cell);
  state.work.cellQueue.clear();
}
