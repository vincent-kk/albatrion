import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { listOpenRow } from '../../instances/listOpenRow';
import { restartItem } from '../../instances/restartItem';
import { parkValue } from '../parkValue';
import { storeHidden } from '../storeHidden';

/**
 * Give an existing item the value a whole array write has for its position. In the caller's array every row is a new
 * one, so it starts over in the same instance; a rule changes the row it finds or proposes to one that waits to appear;
 * an array that just appeared brings the rows it will show.
 * @param state - The state inside the write.
 * @param item - The representative occurrence of the item.
 * @param value - The value at its position.
 * @param writer - Who installs the array.
 */
export function placeItem(
  state: State,
  item: number,
  value: unknown,
  writer: Writer,
): void {
  const live = resolveLiveItem(state, item);
  if (writer === 'input') restartItem(state, item, value);
  else if (writer === 'entry') storeHidden(state, item, value);
  else if (state.live[live])
    state.installValue[live](state, live, value, writer);
  // What the field of the row keeps is not the value the rule gives.
  else return parkValue(state, live, value, writer, true);
  listOpenRow(state, item);
}
