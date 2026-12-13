import { hasOwnProperty } from '@winglet/common-utils/lib';
import type { Form } from '../../../types/form';
import { EMPTY } from '../../../constants/empty';
import { isRecord } from '../../values/isRecord';
import { readOwnKey } from '../../values/readOwnKey';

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
  const record = isRecord(value) ? value : EMPTY;
  for (const [name, children] of graph.childByKey[form.local[object]]!) {
    if (!hasOwnProperty(record, name) && !clearOmitted) continue;
    const portion = readOwnKey(record, name);
    for (const child of children) {
      const id = instance[child];
      form.installValue[id](form, id, portion, true);
    }
  }
}
