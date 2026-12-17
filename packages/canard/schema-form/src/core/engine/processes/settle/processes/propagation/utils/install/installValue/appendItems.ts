import type { Form } from '../../../../../structures/state/types/form';
import { createItem } from '../../instances/createItem';
import { relive } from '../../presence/relive';

/**
 * Creates the items of an array's places past its item list under a whole write (MODEL 86, 397: every place up to the
 * written length and the prefix length holds an instance), each without original and made live.
 * @param form - The mounted form; creates items and writes their `pos`.
 * @param array - The array occurrence id.
 * @param list - The array's item list; extended to `places`.
 * @param next - The written items.
 * @param places - The number of places the array holds after the write.
 */
export function appendItems(
  form: Form,
  array: number,
  list: number[],
  next: readonly unknown[],
  places: number,
) {
  for (let index = list.length; index < places; index++) {
    const item = createItem(form, array, next[index], undefined, index);
    form.pos[item] = list.push(item) - 1;
    relive(form, item);
  }
}
