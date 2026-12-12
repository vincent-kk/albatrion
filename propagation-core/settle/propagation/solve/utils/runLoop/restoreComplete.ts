import { GATE } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { readPath } from '../../../utils/address/readPath';
import { isSameFact } from '../../../utils/values/isSameFact';
import { decide } from '../decide';
import { markBoxesUp } from './markBoxesUp';

/**
 * Ends an exhausted loop run (MODEL 224): restores the last complete sweep and appends the paths of the members the
 * run processes to `form.error`, a gate named by its host.
 * @param form - The mounted form; writes `solved` of the restored derived fields, the gates' decisions through
 * `decide`, and `error`.
 * @param ids - The component's members in sweep order.
 * @param complete - Each member's `solved` after the last complete sweep, by index of `ids`.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; gains those above a restored member.
 */
export function restoreComplete(
  form: Form,
  ids: number[],
  complete: unknown[],
  isBox: Set<number>,
  dirty: Set<number>,
) {
  const paths = ids
    .filter((id) => form.kind[id] === GATE || form.live[id])
    .map((id) =>
      readPath(
        form,
        form.kind[id] === GATE
          ? form.inst[id][form.tmpl[id].owner[form.local[id]]]
          : id,
      ),
    );
  for (let i = 0; i < ids.length; i++) {
    if (form.kind[ids[i]] === GATE) decide(form, ids[i], complete[i] === true);
    else if (!isSameFact(form.solved[ids[i]], complete[i])) {
      form.solved[ids[i]] = complete[i];
      markBoxesUp(form, isBox, dirty, ids[i]);
    }
  }
  form.error = [...(form.error ?? []), ...paths];
}
