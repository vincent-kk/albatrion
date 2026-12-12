import { UNDO } from '../../../../constants/journalKinds';
import type { Form } from '../../../../types/form';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register a position cell at position `k` of an array instance's `watch`, or remove it; journaled by its inverse.
 * An array left with no watched position holds `undefined`, so a notification there costs nothing.
 * @param form - The form; changes `watch` of `array` and appends one journal entry.
 * @param array - The array occurrence I_j.
 * @param k - The position k_j.
 * @param cell - The position cell.
 * @param level - j, the level at which the cell reads this array.
 * @param isOn - True to register, false to remove.
 */
export function toggleWatch(form: Form, array: number, k: number, cell: number, level: number, isOn: boolean): void {
  applyWatch(form, array, k, cell, level, isOn);
  journalCall(form, UNDO, () => applyWatch(form, array, k, cell, level, !isOn));
}

/** The change itself, unjournaled. */
function applyWatch(form: Form, array: number, k: number, cell: number, level: number, isOn: boolean): void {
  const watch = (form.watch[array] ??= new Map());
  const list = watch.get(k) ?? [];
  let at = 0;
  while (at < list.length && list[at] !== cell) at += 2;
  if (isOn) watch.set(k, [...list, cell, level]);
  else if (list.length > 2) watch.set(k, [...list.slice(0, at), ...list.slice(at + 2)]);
  else watch.delete(k);
  if (watch.size === 0) form.watch[array] = undefined;
}
