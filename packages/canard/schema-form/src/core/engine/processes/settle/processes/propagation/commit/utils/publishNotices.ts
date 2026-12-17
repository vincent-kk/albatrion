import { FLAG } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Publish each listed field's solved value and notify the computing-part observations.
 * @param form - The mounted form at commit.
 * @param notify - The occurrences to publish, in publication order.
 */
export function publishNotices(form: Form, notify: readonly number[]) {
  for (let notifyIndex = 0; notifyIndex < notify.length; notifyIndex++) {
    const id = notify[notifyIndex];
    const flag = form.kind[id] === FLAG;
    if (!flag) form.published[id] = form.solved[id];
    const list =
      form.listeners[
        flag ? form.instanceMap[id][form.template[id].owner[form.local[id]]] : id
      ];
    if (list) for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex]();
  }
}
