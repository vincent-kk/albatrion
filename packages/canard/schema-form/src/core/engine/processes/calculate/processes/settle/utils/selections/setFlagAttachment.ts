import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Decide an attached flag anew or forget a detached presentation result.
 * @param state - The working state and its journal.
 * @param id - The mounted flag.
 * @param attached - Whether its declaration currently applies to a live field.
 */
export function setFlagAttachment(
  state: State,
  id: number,
  attached: boolean,
): void {
  journalWrite(state, state.key, id, state.key[id]);
  state.key[id] = undefined;
  if (attached) state.work.flagQueue.add(id);
  else {
    journalWrite(state, state.solved, id, state.solved[id]);
    state.solved[id] = undefined;
  }
}
