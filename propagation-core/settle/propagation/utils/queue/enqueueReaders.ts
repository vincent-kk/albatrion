import type { Form } from '../../types/form';
import { enqueue } from './enqueue';

/**
 * Queue every reader of an occurrence: its template's readers in the same instance, and the readers registered
 * from item instances of an enclosed template.
 * @param form - The form; queues through `enqueue`.
 * @param id - An occurrence id whose read value changed.
 */
export function enqueueReaders(form: Form, id: number) {
  const readers = form.tmpl[id].readers[form.local[id]];
  const m = form.inst[id];
  if (readers !== undefined)
    for (let i = 0; i < readers.length; i++) enqueue(form, m[readers[i]]);
  const outer = form.extReaders[id];
  if (outer !== undefined) for (const r of outer) enqueue(form, r);
}
