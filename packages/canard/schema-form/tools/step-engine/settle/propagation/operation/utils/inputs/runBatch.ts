import { FLAG } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { isDeepSame } from '../../../utils/values/isDeepSame';

/**
 * Run a batch: the operations `run` performs publish as usual, but listeners wait for the outermost batch end, where
 * one delivery compares each node's published value with its value at batch start and calls the listeners of those
 * that differ (a flag is always delivered). Batches nest.
 * @param form - The mounted form; counts `form.batchDepth` and empties `form.batchBefore` at the outermost end.
 * @param run - A callback performing the member operations. An error it throws propagates after the delivery.
 */
export function runBatch(form: Form, run: () => void) {
  form.batchDepth++;
  try {
    run();
  } finally {
    if (--form.batchDepth === 0) {
      const before = [...form.batchBefore];
      form.batchBefore.clear();
      for (const [id, value] of before) {
        const flag = form.kind[id] === FLAG;
        if (!flag && isDeepSame(value, form.published[id])) continue;
        const list =
          form.listeners[
            flag ? form.inst[id][form.tmpl[id].owner[form.local[id]]] : id
          ];
        if (list) for (let j = 0; j < list.length; j++) list[j]();
      }
    }
  }
}
