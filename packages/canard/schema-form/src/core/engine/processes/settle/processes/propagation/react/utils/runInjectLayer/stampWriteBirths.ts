import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { Form } from '../../../../../structures/state/types/form';
import type { ReactionAncestry } from '../../../../../structures/state/types/reactionLineage';

/**
 * Stamp the addressed place and any supplied declared descendants created by this write (MODEL 289).
 * Omitted descendants take the Solve's joined ancestry.
 * @param form - The form after installing this write.
 * @param id - Address reached by the write.
 * @param value - The supplied portion.
 * @param ancestry - The write's charge.
 */
export function stampWriteBirths(form: Form, id: number, value: unknown, ancestry: ReactionAncestry): void {
  const state = form.injections!;
  for (let current = id; state.births.has(current) && !state.ancestry.has(current); current = form.parent[current])
    state.ancestry.set(current, ancestry);
  if (Array.isArray(value) && form.items[id]) {
    form.items[id]!.forEach((child, position) => {
      if (position in value) stampWriteBirths(form, child, value[position], ancestry);
    });
  } else if (isPlainObject(value)) {
    for (const [key, list] of form.template[id].childByKey[form.local[id]] ?? []) {
      const supplied = getOwnProperty(value, key);
      if (supplied !== undefined) stampWriteBirths(form, form.instanceMap[id][list[0]], supplied, ancestry);
    }
  }
}
