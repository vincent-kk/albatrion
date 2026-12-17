import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { Form } from '../../../../../structures/state/types/form';
import { EMPTY } from '../../../../../structures/state/constants/empty';

/**
 * Install the named portions accessible to an object twin during a write to its leaf twin.
 * @param form - The mounted form and operation journal.
 * @param object - Its alternate object layout.
 * @param value - The supplied portion.
 * @param clearOmitted - Whether the supplied input replaces a live leaf's payload.
 */
export function installTwinChildren(form: Form, object: number, value: unknown, clearOmitted: boolean): void {
  const graph = form.template[object];
  const instance = form.instanceMap[object];
  const record = isPlainObject(value) ? value : EMPTY;
  for (const [name, children] of graph.childByKey[form.local[object]]!) {
    if (!hasOwnProperty(record, name) && !clearOmitted) continue;
    const portion = getOwnProperty(record, name);
    for (const child of children) {
      const id = instance[child];
      form.installValue[id](form, id, portion, true);
    }
  }
}
