import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Give an array a new list of its items to edit, so the former list stays as a rollback restores it.
 * @param state - The state; journals `items`.
 * @param array - An array occurrence.
 * @returns The list the array has now.
 */
export function copyItems(state: State, array: number): number[] {
  const list = state.items[array]!.slice();
  journalWrite(state, 'items', array);
  state.items[array] = list;
  return list;
}
