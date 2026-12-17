import { UNDO } from '../../../../constants/journalKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register a position cell as a reader of its target `q` (`ext(q)`, rule P1a R3), or remove it; journaled by its
 * inverse, which also restores an absent registration set. The target's `setLeaf` and `relive` then queue the cell
 * through `enqueueReaders`.
 * @param state - The state; changes `extReaders` of `q` and appends one journal entry.
 * @param occurrence - The target occurrence.
 * @param cell - The position cell.
 * @param isOn - True to register, false to remove.
 */
export function toggleReader(state: State, occurrence: number, cell: number, isOn: boolean): void {
  const had = state.extReaders[occurrence];
  const set = (state.extReaders[occurrence] ??= new Set());
  if (isOn) set.add(cell);
  else set.delete(cell);
  journalCall(state, UNDO, () => (isOn ? set.delete(cell) : set.add(cell), (state.extReaders[occurrence] = had)));
}
