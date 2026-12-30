import {
  CELL,
  GATE,
  SELECTION,
} from '../../../../structures/graph/constants/occurrenceKinds';
import { IS_PRESENTATION } from '../../../../structures/graph/constants/presentationKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Put a reader on the work list of the step that evaluates it: a condition or a selection waits for the layout step, a
 * position cell for the next publication, a presentation rule for the settled values, and a formula for the next wave.
 * @param state - The state; the reader joins one of its queues, once however often it is reached.
 * @param id - A reader whose reads may have changed.
 */
export function enqueue(state: State, id: number): void {
  const kind = state.kind[id];
  if (kind === GATE || kind === SELECTION) {
    if (state.queuedAt[id] === state.revision) return;
    state.queuedAt[id] = state.revision;
    state.work.heap.push(id);
  } else if (kind === CELL) state.work.cellQueue.add(id);
  else if (IS_PRESENTATION[kind]) state.work.flagQueue.add(id);
  else if (state.queuedAt[id] !== state.observation) {
    state.queuedAt[id] = state.observation;
    state.work.ruleQueue.add(id);
  }
}
