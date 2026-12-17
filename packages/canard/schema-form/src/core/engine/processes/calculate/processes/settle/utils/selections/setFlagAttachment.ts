import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { enqueue } from '../queue/enqueue';

/**
 * Force an attached flag or forget a detached presentation result.
 * @param state - The active Solve and operation journal.
 * @param id - The mounted flag.
 * @param attached - Whether its declaration currently applies to a live field.
 */
export function setFlagAttachment(state: State, id: number, attached: boolean): void {
  if (attached) {
    state.forcedAt[id] = state.revision;
    enqueue(state, id);
  } else {
    journalWrite(state, state.key, id, state.key[id]);
    state.key[id] = undefined;
    journalWrite(state, state.solved, id, state.solved[id]);
    state.solved[id] = undefined;
  }
}
