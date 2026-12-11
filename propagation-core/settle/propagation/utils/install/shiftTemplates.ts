import type { Form } from '../../types/form';
import { createItem } from '../instances/createItem';
import { readItemTemplate } from '../instances/readItemTemplate';
import { retireItem } from '../instances/retireItem';
import { relive } from '../presence/relive';
import { collectSource } from '../readings/collectSource';

/**
 * After a list edit at `from`, give each position i >= from whose instance was made from another template than
 * position i selects a fresh instance of the right template, carrying the moved source and no original data.
 * Only tuples with a prefix can need this.
 *
 * @param form - the mounted form; retires and creates items, journaled, and revives the new ones.
 * @param array - a live array occurrence id.
 * @param from - the first position affected by the edit.
 */
export function shiftTemplates(form: Form, array: number, from: number) {
  if (form.tmpl[array].prefix[form.local[array]] === null) return;
  const list = form.items[array]!;
  for (let i = from; i < list.length; i++) {
    const old = list[i];
    if (form.tmpl[old] === readItemTemplate(form, array, i)) continue;
    const moved = collectSource(form, old);
    retireItem(form, old);
    const id = createItem(form, array, moved, undefined, i);
    list[i] = id;
    form.pos[id] = i;
    relive(form, id);
  }
}
