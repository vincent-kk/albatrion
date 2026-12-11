import { FLAG } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';

/**
 * Collect the fields whose reading the last operation may have changed, from the computing part's own lists: the
 * occurrences its commit published (a flag stands for its field) and the slots whose stored source differs from the
 * value at their first touch. Cost follows those lists.
 * @param form - The core state after the operation.
 * @param fieldCount - Number of field occurrences (fields are the first occurrences).
 * @returns The fields, ascending and unique.
 */
export function collectChanged(form: Form, fieldCount: number): number[] {
  const seen = new Set<number>();
  for (const at of form.lastNotify) {
    const id = form.kind[at] === FLAG ? form.graph.owner[at] : at;
    if (id < fieldCount) seen.add(id);
  }
  const touched = form.sourceTouched;
  for (let i = 0; i < touched.length; i++) {
    const slot = touched[i];
    const before = form.sourceBefore[i];
    const now = form.stored[slot];
    if (slot < fieldCount && now !== before && !(now !== now && before !== before)) seen.add(slot);
  }
  return [...seen].sort((left, right) => left - right);
}
