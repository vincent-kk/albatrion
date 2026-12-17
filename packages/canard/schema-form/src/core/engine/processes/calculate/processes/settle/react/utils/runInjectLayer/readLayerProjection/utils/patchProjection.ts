import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import type { Form } from '../../../../../../../structures/state/types/form';

/**
 * Copy and patch a continuing branch, leaving insertion to the layout-ordered builder.
 * @param form - The layer's completed Solve.
 * @param previous - The branch's prior projection.
 * @param reached - Child occurrences whose placed readings may differ.
 * @param place - Read the child's placed value.
 * @returns The patched branch, or undefined when its layout needs assembly.
 */
export function patchProjection(form: Form, previous: unknown, reached: Set<number>, place: (form: Form, child: number) => unknown): unknown {
  if (Array.isArray(previous)) {
    const result = previous.slice();
    for (const child of reached) result[form.pos[child]] = place(form, child);
    return result;
  }
  if (!isPlainObject(previous)) return undefined;
  const result = { ...previous };
  for (const child of reached) {
    const key = form.template[child].key[form.local[child]];
    const value = place(form, child);
    if (value === undefined) delete result[key];
    else if (hasOwnProperty(previous, key)) setDataProperty(result, key, value);
    else return undefined;
  }
  return result;
}
