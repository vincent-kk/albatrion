import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set an array's member count (`State.members`, MODEL 86): journaled like every persistent write; a change stamps
 * `itemsAt`.
 * @param state - The mounted state; changes `members` and `itemsAt` and appends to the journal.
 * @param array - An array occurrence with an item template.
 * @param count - The new member count, at most the array's item list length.
 */
export function setMembers(state: State, array: number, count: number) {
  if (state.members[array] === count) return;
  if (state.graph.contractGates) state.markSource(state, state.slot[array]);
  journalWrite(state, state.members, array, state.members[array]);
  state.members[array] = count;
  state.itemsAt[array] = state.operation;
}
