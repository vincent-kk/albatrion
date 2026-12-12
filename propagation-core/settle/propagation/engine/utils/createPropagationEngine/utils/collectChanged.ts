import { ARRAY, FLAG, LEAF, OBJECT } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';
import { isSame } from '../../../../utils/values/isSame';

/**
 * Collect the fields whose reading the last operation may have changed, from the computing part's own lists: the
 * occurrences its commit published (a flag stands for its field, found through its template) and the slots whose
 * stored source differs from the value at their first touch (a slot is the first field occurrence at its address).
 * Cost follows those lists.
 * @param form - The core state after the operation.
 * @param seen - Gains the field occurrences, each once.
 * @returns `seen`.
 */
export function collectChanged(form: Form, seen: Set<number>): Set<number> {
  for (const at of form.lastNotify) {
    const id = form.kind[at] === FLAG ? form.inst[at][form.tmpl[at].owner[form.local[at]]] : at;
    if (isField(form.kind[id])) seen.add(id);
  }
  const touched = form.sourceTouched;
  for (let i = 0; i < touched.length; i++) {
    const slot = touched[i];
    const before = form.sourceBefore[i];
    const now = form.stored[slot];
    if (!isSame(now, before) && isField(form.kind[slot])) seen.add(slot);
  }
  return seen;
}

function isField(kind: number): boolean {
  return kind === OBJECT || kind === LEAF || kind === ARRAY;
}
