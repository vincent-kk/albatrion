import type { Form } from '../../types/form';

/**
 * Tell whether an occurrence belongs to the instance tree: each item root on its path is its array's member.
 * @param form - The form; reads the instance map, parents, array items and positions.
 * @param id - An occurrence id, including one of a removed or replaced item instance.
 * @returns False when an item root on the path has been dropped from its array.
 */
export function isAttached(form: Form, id: number): boolean {
  for (
    let r = form.inst[id][0];
    form.parent[r] >= 0;
    r = form.inst[form.parent[r]][0]
  )
    if (form.items[form.parent[r]]?.[form.pos[r]] !== r) return false;
  return true;
}
