import type { Form } from '../../types/form';
import { copyValue } from '../values/copyValue';
import { activate } from './activate';
import { installInitial } from './installInitial';
import { instantiate } from './instantiate';
import { readItemTemplate } from './readItemTemplate';

/**
 * Create a fresh item instance of an array, holding its supplied source and original data; it is not yet live.
 *
 * @param form - the mounted form; allocates the instance, stores its sources and queues its derived occurrences.
 * @param array - an array occurrence id whose item template exists at `position`.
 * @param value - the source the item takes.
 * @param original - the value that created the item, or undefined when a whole write or template shift did.
 * @param position - the index the item will take in the array, which selects the prefix or tail template.
 * @returns the occurrence id of the new item root.
 */
export function createItem(
  form: Form,
  array: number,
  value: unknown,
  original: unknown,
  position: number,
): number {
  const T = readItemTemplate(form, array, position);
  const map = instantiate(
    form,
    T,
    form.inst[array],
    array,
    form.depth[array] + 1,
  );
  // (MODEL 411): items nested in a slot created without original data have none either.
  installInitial(form, map[0], value, original !== undefined);
  form.original[map[0]] = copyValue(original);
  activate(form, T, map);
  return map[0];
}
