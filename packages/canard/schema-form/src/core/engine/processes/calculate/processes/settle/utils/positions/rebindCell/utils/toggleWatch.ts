import type { State } from '../../../../../../structures/state/types/state';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register a position cell at position `occurrence` of an array instance's `watch`, or remove it; journaled by its inverse.
 * An array left with no watched position holds `undefined`, so a notification there costs nothing.
 * @param state - The state; changes `watch` of `array` and appends one journal entry.
 * @param array - The array occurrence the cell reads at `level`.
 * @param occurrence - The position the cell reads there.
 * @param cell - The position cell.
 * @param level - The level of the cell's address that reads this array, from 1.
 * @param isOn - True to register, false to remove.
 */
export function toggleWatch(state: State, array: number, occurrence: number, cell: number, level: number, isOn: boolean): void {
  applyWatch(state, array, occurrence, cell, level, isOn);
  journalCall(state, () => applyWatch(state, array, occurrence, cell, level, !isOn));
}

/** The change itself, unjournaled. */
function applyWatch(state: State, array: number, occurrence: number, cell: number, level: number, isOn: boolean): void {
  const watch = (state.watch[array] ??= new Map());
  const list = watch.get(occurrence) ?? [];
  let at = 0;
  while (at < list.length && list[at] !== cell) at += 2;
  if (isOn) watch.set(occurrence, [...list, cell, level]);
  else if (list.length > 2) watch.set(occurrence, [...list.slice(0, at), ...list.slice(at + 2)]);
  else watch.delete(occurrence);
  if (watch.size === 0) state.watch[array] = undefined;
}
