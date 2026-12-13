import { FLAG } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Publish each listed occurrence's solved value and call the listeners of its node (MODEL 419, batches: inside a batch
 * each member publishes and the listeners wait for the outermost batch end). A flag publishes nothing of its own and
 * calls the listeners of the field that owns it.
 * @param form - The mounted form at commit. Sets `published` of every listed non-flag occurrence; in a batch records
 * each occurrence's first published value in `batchBefore`; outside a batch calls the listeners in list order.
 * @param notify - The occurrences to publish, in publication order.
 */
export function publishNotices(form: Form, notify: readonly number[]) {
  for (let i = 0; i < notify.length; i++) {
    const id = notify[i];
    const flag = form.kind[id] === FLAG;
    if (form.batchDepth > 0 && !form.batchBefore.has(id))
      form.batchBefore.set(id, form.published[id]);
    if (!flag) form.published[id] = form.solved[id];
    if (form.batchDepth > 0) continue;
    const list =
      form.listeners[
        flag ? form.inst[id][form.tmpl[id].owner[form.local[id]]] : id
      ];
    if (list) for (let j = 0; j < list.length; j++) list[j]();
  }
}
