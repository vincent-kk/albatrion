import type { Form } from '../../../../../structures/state/types/form';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';

/**
 * Tell whether an occurrence belongs to the instance tree: each item root on its path is its array's member.
 * @param form - The form; reads the instance map, parents, array items and positions.
 * @param id - An occurrence id, including one of a removed or replaced item instance.
 * @returns False when an item root on the path has been dropped from its array.
 */
export function isAttached(form: Form, id: number): boolean {
  for (
    let instanceMap = form.instanceMap[id][0];
    form.parent[instanceMap] >= 0;
    instanceMap = form.instanceMap[form.parent[instanceMap]][0]
  ) {
    const parent = form.parent[instanceMap];
    if (form.kind[parent] === ARRAY) {
      if (form.items[parent]?.[form.pos[instanceMap]] !== instanceMap) return false;
    } else if (findLiveChild(form, parent, form.template[instanceMap].key[0]) !== instanceMap) return false;
  }
  return true;
}
