import { ARRAY, FLAG, LEAF, OBJECT, VIRTUAL } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';
import { findLiveTwin } from '../../../../utils/selections/findLiveTwin';
import { isSame } from '../../../../utils/values/isSame';

/**
 * Collect the fields whose reading the last operation may have changed, from the computing part's own lists: the
 * occurrences its commit published (a flag stands for its field, found through its template) and the slots whose
 * stored source differs from the value at their first touch (a slot is the first field occurrence at its address).
 * Cost follows those lists.
 * @param form - The core state after the operation.
 * @returns Changed occurrences in first-reach order, using the live twin at each selected address.
 */
export function collectChanged(form: Form): Set<number> {
  const seen = new Set(form.readingCandidates);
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
  if (!form.graph.contractGates) return seen;
  const readings = new Set<number>();
  for (const id of seen) {
    const live = form.tmpl[id].selections?.has(form.local[id]) ? findLiveTwin(form, id) : id;
    readings.add(live < 0 ? id : live);
  }
  return readings;
}

function isField(kind: number): boolean {
  return kind === OBJECT || kind === LEAF || kind === ARRAY || kind === VIRTUAL;
}
