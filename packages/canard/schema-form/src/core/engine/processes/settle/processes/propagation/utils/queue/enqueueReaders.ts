import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from './enqueue';

/**
 * Queue every reader of an occurrence: its template's readers in the same instance, and the readers registered
 * from item instances of an enclosed template.
 * @param form - The form; queues through `enqueue`.
 * @param id - An occurrence id whose read value changed.
 */
export function enqueueReaders(form: Form, id: number) {
  const readers = form.template[id].readers[form.local[id]];
  const instanceMap = form.instanceMap[id];
  if (readers !== undefined)
    for (let readerIndex = 0; readerIndex < readers.length; readerIndex++) enqueue(form, instanceMap[readers[readerIndex]]);
  const outer = form.extReaders[id];
  if (outer !== undefined) for (const dependency of outer) enqueue(form, dependency);
}
