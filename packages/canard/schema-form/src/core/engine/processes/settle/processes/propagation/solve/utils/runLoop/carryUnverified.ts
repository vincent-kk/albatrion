import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Carries on the work list the members a loop run processes (gates and live derived fields) that it did not verify in
 * this revision (a candidate reached without a verification stays pending).
 * @param form - The mounted form; appends to `pending`.
 * @param ids - The component's members in sweep order.
 * @param rev - The revision of the run.
 */
export function carryUnverified(form: Form, ids: number[], rev: number) {
  for (const id of ids)
    if (
      (form.kind[id] === GATE || form.live[id]) &&
      form.verifiedAt[id] !== rev
    )
      form.pending.push(id);
}
