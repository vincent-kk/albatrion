import {
  PHASE_ENTRY,
  PHASE_INPUT,
} from '../../../../../structures/state/constants/writePhase';
import type { State } from '../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { restartItem } from '../../instances/restartItem';
import { storeHidden } from '../storeHidden';

/**
 * Give an existing item the value a whole array write has for its position. In the caller's array every row is a new
 * one, so it starts over in the same instance; a rule changes the row it finds; an array that just appeared brings the
 * rows it will show.
 * @param state - The state inside the write.
 * @param item - The representative occurrence of the item.
 * @param value - The value at its position.
 */
export function placeItem(state: State, item: number, value: unknown): void {
  if (state.writePhase === PHASE_INPUT) return restartItem(state, item, value);
  if (state.writePhase === PHASE_ENTRY) return storeHidden(state, item, value);
  const live = resolveLiveItem(state, item);
  state.installValue[live](state, live, value);
}
