import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { Form } from '../../../../structures/state/types/form';
import { createItem } from '../instances/createItem';
import { readItemTemplate } from '../instances/readItemTemplate';
import { retireItem } from '../instances/retireItem';
import { notifyItems } from '../positions/notifyItems';
import { relive } from '../presence/relive';
import { readKeptValue } from '../../../../structures/state/utils/readings/readKeptValue';
import { carryMemberOriginals } from './shiftTemplates/carryMemberOriginals';
import { collectSource } from '../../../../structures/state/utils/readings/collectSource';

/**
 * After a list edit at `from`, give each position i >= from whose instance was made from another template than
 * position i selects a fresh instance of the right template, carrying the moved source and the moved item's original
 * (the original moves with the value, as it does for an item that keeps its instance; product: load ['q','w'],
 * insert(1, -3) gives /a1/2 the original "w"). Only tuples with a prefix can need this.
 *
 * @param form - the mounted form; retires and creates items, journaled, and revives the new ones.
 * @param array - a live array occurrence id.
 * @param from - the first position affected by the edit.
 */
export function shiftTemplates(form: Form, array: number, from: number) {
  if (form.template[array].prefix[form.local[array]] === null) return;
  const list = form.items[array]!;
  for (let listIndex = from; listIndex < list.length; listIndex++) {
    const old = list[listIndex];
    if (form.template[old] === readItemTemplate(form, array, listIndex)) continue;
    const moved = form.graph.contractGates ? removeUndefined(readKeptValue(form, old), COPY_REMOVE_UNDEFINED_OPTIONS) : collectSource(form, old);
    retireItem(form, old);
    const id = createItem(form, array, moved, undefined, listIndex);
    if (form.graph.contractGates) carryMemberOriginals(form, old, id);
    else form.original[id] = form.original[old];
    list[listIndex] = id;
    notifyItems(form, array, listIndex, listIndex + 1);
    form.pos[id] = listIndex;
    relive(form, id);
  }
}
