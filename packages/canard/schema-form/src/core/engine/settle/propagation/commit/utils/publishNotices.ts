import { FLAG } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Publish each listed field's solved value and notify the computing-part observations.
 * @param form - The mounted form at commit.
 * @param notify - The occurrences to publish, in publication order.
 */
export function publishNotices(form: Form, notify: readonly number[]) {
  for (let i = 0; i < notify.length; i++) {
    const id = notify[i];
    const flag = form.kind[id] === FLAG;
    if (!flag) form.published[id] = form.solved[id];
    const list =
      form.listeners[
        flag ? form.inst[id][form.tmpl[id].owner[form.local[id]]] : id
      ];
    if (list) for (let j = 0; j < list.length; j++) list[j]();
  }
}
