import { isSameValueZero } from '@winglet/common-utils/lib';

import { ARRAY, FLAG, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';

/**
 * List the changed non-container occurrences whose published value the commit replaces (MODEL 123, `out(p)` of a
 * leaf): every flag, and every leaf whose solved value differs from its published one. A value re-copied with equal
 * content keeps its published object and is not listed.
 * @param form - The mounted form at commit. Reads `kind` and `published`; sets `solved` of a re-copied equal value
 * back to its published object.
 * @param changed - The occurrences the operation changed (`form.changed`).
 * @param count - The number of entries of `changed` to read.
 * @returns A new list of the occurrences to publish, in `changed` order.
 */
export function listChangedLeaves(
  form: Form,
  changed: readonly number[],
  count: number,
): number[] {
  const notify: number[] = [];
  for (let index = 0; index < count; index++) {
    const id = changed[index];
    if (form.kind[id] === OBJECT || form.kind[id] === ARRAY) continue;
    if (form.kind[id] === FLAG) notify.push(id);
    else if (!isSameValueZero(form.published[id], form.solved[id])) {
      const solvedValue = form.solved[id];
      if (
        solvedValue !== null &&
        typeof solvedValue === 'object' &&
        isSameOutput(form.published[id], solvedValue)
      )
        form.solved[id] = form.published[id];
      else notify.push(id);
    }
  }
  return notify;
}
