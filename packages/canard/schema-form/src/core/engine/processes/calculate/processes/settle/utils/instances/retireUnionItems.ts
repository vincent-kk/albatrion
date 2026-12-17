import type { State } from '../../../../structures/state/types/state';
import { retireItem } from './retireItem';
import { setMembers } from './setMembers';
import { journalWrite } from '../journal/journalWrite';
import { notifyItems } from '../positions/notifyItems';

/**
 * End the array route's membership when its own source changes to a different route (MODEL 84, 280).
 * @param state - The working state and its rollback journal.
 * @param id - The owner whose former array membership is replaced.
 */
export function retireUnionItems(state: State, id: number): void {
  const before = state.items[id]!;
  if (!before.length) return;
  setMembers(state, id, 0);
  journalWrite(state, state.items, id, before);
  state.items[id] = [];
  for (const child of before) retireItem(state, child);
  notifyItems(state, id, 0, before.length, before);
}
