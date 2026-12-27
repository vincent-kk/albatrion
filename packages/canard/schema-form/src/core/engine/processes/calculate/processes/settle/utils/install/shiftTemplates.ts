import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { createItem } from '../instances/createItem';
import { readItemTemplate } from '../instances/readItemTemplate';
import { retireItem } from '../instances/retireItem';
import { notifyItems } from '../positions/notifyItems';
import { carryFields } from './shiftTemplates/carryFields';
import { carryMemberOriginals } from './shiftTemplates/carryMemberOriginals';
import { isEmptyPortion } from './shiftTemplates/isEmptyPortion';
import { holdRow } from './holdRow';
import { placePortion } from './placePortion';
import { storeHidden } from './storeHidden';
import { readPortion } from './shiftTemplates/readPortion';
import { takeRow } from './shiftTemplates/takePortion';

/**
 * After a list edit at `from`, give each position i >= from whose instance was made from another template than
 * position i selects a fresh instance of the right template, carrying the moved source and the moved item's original
 * (the original moves with the value, as it does for an item that keeps its instance; product: load ['q','w'],
 * insert(1, -3) gives /a1/2 the original "w"). Only tuples with a prefix can need this.
 *
 * @param state - the mounted form; retires and creates items, journaled; the new ones join `layoutQueue`.
 * @param array - a live array occurrence id.
 * @param from - the first position affected by the edit.
 */
export function shiftTemplates(state: State, array: number, from: number) {
  if (state.template[array].prefix[state.local[array]] === null) return;
  const list = state.items[array]!;
  for (let listIndex = from; listIndex < list.length; listIndex++) {
    const old = list[listIndex];
    if (state.template[old] === readItemTemplate(state, array, listIndex))
      continue;
    const { own, field } = takeRow(state, old);
    const isEmpty = isEmptyPortion(field);
    // The edited row brings its value to whoever has the new place; what a field keeps there goes first.
    const moved = isEmpty ? own : readPortion(field);
    const id = createItem(state, array, moved, undefined, listIndex);
    const isReserved = isReservedName(state, id);
    if (!isEmpty) placePortion(state, id, field);
    else if (!isReserved) storeHidden(state, id, undefined);
    if (!isReserved) {
      holdRow(
        state,
        id,
        own === undefined ? state.placeChild[old](state, old) : own,
      );
      state.work.rows.delete(id);
    } else if (own === undefined) carryFields(state, old, id);
    const { arrivals } = state.work;
    if (arrivals.has(old)) arrivals.set(id, arrivals.get(old));
    arrivals.delete(old);
    retireItem(state, old);
    carryMemberOriginals(state, old, id);
    list[listIndex] = id;
    notifyItems(state, array, listIndex, listIndex + 1);
    state.pos[id] = listIndex;
    state.work.layoutQueue.add(id);
  }
}
