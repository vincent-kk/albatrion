import { UNDO } from '../../constants/journalKinds';
import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { journalWrite } from '../journal/journalWrite';
import { journalCall } from '../journal/journalCall';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live and not solved, and its
 * external-reader registrations are removed (MODEL line 86: it leaves with its sources). The range is freed at the
 * operation's commit.
 *
 * @param form - the mounted form; appends to `retiredNow` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 */
export function retireItem(form: Form, item: number) {
  const map = form.inst[item];
  const T = form.tmpl[item];
  form.retiredNow.push([T, map[0]]);
  for (let i = 0; i < T.count; i++) {
    const id = map[i];
    if (form.kind[id] === ARRAY)
      for (const sub of form.items[id]!) retireItem(form, sub);
    journalWrite(form, form.live, id, form.live[id]);
    journalWrite(form, form.solved, id, form.solved[id]);
    form.live[id] = false;
    form.solved[id] = undefined;
    if (T.formula[i])
      for (const k of T.reads[i])
        if (k >= T.count) {
          const set = form.extReaders[map[k]]!;
          set.delete(id);
          journalCall(form, UNDO, () => set.add(id));
        }
  }
}
