import type { Form } from '../../../../structures/state/types/form';
import { instantiate } from './instantiate';
import { readItemTemplate } from './readItemTemplate';

/**
 * Instantiates the item template of an array at a position: the prefix template for a prefix place, else the tail
 * template (MODEL 86). The step shared by `createItem` and `installInitial`, which then install the item's source and
 * original and activate it; it holds no source yet and is not live.
 * @param form - The mounted form; allocates the instance and writes its `pos`.
 * @param array - An array occurrence id whose item template exists at `position`.
 * @param position - The index the item will take in the array.
 * @returns The instance map of the new item; its root is entry 0 and its template is `form.template` of the root.
 */
export function instantiateItem(
  form: Form,
  array: number,
  position: number,
): number[] {
  const map = instantiate(
    form,
    readItemTemplate(form, array, position),
    form.instanceMap[array],
    array,
    form.depth[array] + 1,
  );
  form.pos[map[0]] = position;
  return map;
}
