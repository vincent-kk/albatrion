import type { State } from '../../../../../../structures/state/types/state';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register a position cell at position `occurrence` of an array instance's `watch`, or remove it; journaled before the change.
 * An array left with no watched position holds `undefined`, so a notification there costs nothing.
 * @param state - The state; changes `watch` of `array` and appends one journal entry.
 * @param array - The address slot of the array: every type of the address shares it.
 * @param occurrence - The position the cell reads there.
 * @param cell - The position cell.
 * @param isOn - True to register, false to remove.
 */
export function toggleWatch(state: State, array: number, occurrence: number, cell: number, isOn: boolean): void {
  const list = state.watch[array]?.get(occurrence) ?? [];
  const next = isOn ? [...list, cell] : list.filter((other) => other !== cell);
  journalCall(state, () => setWatch(state, array, occurrence, list));
  setWatch(state, array, occurrence, next);
}

/** Replace the cells that read one position, unjournaled. */
function setWatch(state: State, array: number, occurrence: number, list: number[]): void {
  const watch = (state.watch[array] ??= new Map());
  if (list.length > 0) watch.set(occurrence, list);
  else watch.delete(occurrence);
  if (watch.size === 0) state.watch[array] = undefined;
}
