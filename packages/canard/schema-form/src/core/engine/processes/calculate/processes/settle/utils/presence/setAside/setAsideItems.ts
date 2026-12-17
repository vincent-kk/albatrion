import type { Aside } from '../../../../../structures/state/types/aside';
import type { State } from '../../../../../structures/state/types/state';
import { setMembers } from '../../instances/setMembers';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Hold a replaced array's membership until the operation commits a type (MODEL 84).
 * @param state - The mounted state and operation journal.
 * @param id - The array occurrence.
 * @param aside - Its address's pending type replacement.
 */
export function setAsideItems(state: State, id: number, aside: Aside): void {
  const items = state.items[id]!;
  if (!items.length || id === aside.entering && state.supplied.has(state.slot[id])) return;
  (aside.arrays ??= []).push([id, items, state.members[id]]);
  journalWrite(state, state.items, id, items);
  state.items[id] = [];
  setMembers(state, id, 0);
}
