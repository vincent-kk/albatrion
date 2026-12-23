import type { State } from '../../../../../structures/state/types/state';
import { flushRebinds } from '../../../utils/positions/flushRebinds';
import { publishOutput } from './publishOutput';
import { settleCell } from './settleCell';

/**
 * Publish what expressions read besides single fields: the output of every changed container some expression reads,
 * deepest first, then the value at every changed position.
 * @param state - The state; empties `publishQueue` and `cellQueue` and queues the readers of what changed.
 */
export function publishWave(state: State): void {
  flushRebinds(state);
  const levels: Set<number>[] = [];
  for (const id of state.work.publishQueue)
    (levels[state.depth[id]] ??= new Set()).add(id);
  state.work.publishQueue.clear();
  for (let depth = levels.length - 1; depth >= 0; depth--)
    for (const id of levels[depth] ?? []) {
      const up = publishOutput(state, id);
      if (up >= 0) (levels[state.depth[up]] ??= new Set()).add(up);
    }
  for (const cell of state.work.cellQueue) settleCell(state, cell);
  state.work.cellQueue.clear();
}
