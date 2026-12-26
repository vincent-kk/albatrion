import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Give the items of an edited list their positions again.
 * @param state - The state; journals `pos`.
 * @param list - The items of an array in their new order.
 * @param from - The first position the edit changed.
 */
export function renumberItems(
  state: State,
  list: readonly number[],
  from: number,
): void {
  for (let index = from; index < list.length; index++) {
    journalWrite(state, 'pos', list[index]);
    state.pos[list[index]] = index;
  }
}
