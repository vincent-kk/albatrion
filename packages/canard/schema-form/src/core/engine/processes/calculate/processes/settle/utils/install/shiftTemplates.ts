import type { State } from '../../../../structures/state/types/state';
import { createItem } from '../instances/createItem';
import { readItemTemplate } from '../instances/readItemTemplate';
import { retireItem } from '../instances/retireItem';
import { notifyItems } from '../positions/notifyItems';
import { carryFields } from './shiftTemplates/carryFields';
import { carryMemberOriginals } from './shiftTemplates/carryMemberOriginals';
import { placePortion } from './shiftTemplates/placePortion';
import { readPortion } from './shiftTemplates/readPortion';
import { takePortion } from './shiftTemplates/takePortion';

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
    const portion = takePortion(state, old);
    const moved = readPortion(portion);
    const id = createItem(state, array, moved, undefined, listIndex);
    placePortion(state, id, portion);
    carryFields(state, old, id);
    const arrival = state.work.arrivals.get(old);
    if (arrival) state.work.arrivals.set(id, arrival);
    state.work.arrivals.delete(old);
    retireItem(state, old);
    if (state.graph.contractGates) carryMemberOriginals(state, old, id);
    else state.original[id] = state.original[old];
    list[listIndex] = id;
    notifyItems(state, array, listIndex, listIndex + 1);
    state.pos[id] = listIndex;
    state.work.layoutQueue.add(id);
  }
}
