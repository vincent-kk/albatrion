import { UNDO } from '../../constants/journalKinds';
import { ARRAY, SELECTION } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';
import { journalCall } from '../journal/journalCall';
import { readExternalTargets } from './readExternalTargets';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live and not solved, and its
 * external-reader registrations are removed (MODEL line 86: it leaves with its sources). The range is freed at the
 * operation's commit.
 *
 * @param form - the mounted form; appends to `retiredNow` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 * @param property - Whether this region shares its root with an enclosing template.
 */
export function retireItem(form: Form, item: number, property = false) {
  const map = form.instanceMap[item];
  const template = form.template[item];
  if (form.injections) {
    const previous = form.retiredNow.length;
    journalCall(form, UNDO, () => { form.retiredNow.length = previous; });
  }
  if (!property || template.count > 1) form.retiredNow.push([template, map[property ? 1 : 0]]);
  for (let templateOccurrence = 0; templateOccurrence < template.count; templateOccurrence++) {
    const id = map[templateOccurrence];
    if (form.template[id] !== template) {
      retireItem(form, id, true);
      continue;
    }
    if (form.kind[id] === ARRAY)
      for (const sub of form.items[id]!) retireItem(form, sub);
    journalWrite(form, form.live, id, form.live[id]);
    journalWrite(form, form.solved, id, form.solved[id]);
    form.live[id] = false;
    form.solved[id] = undefined;
    if (template.formula[templateOccurrence] || template.kind[templateOccurrence] === SELECTION)
      for (const readOccurrence of template.reads[templateOccurrence])
        if (readOccurrence >= template.count) for (const target of readExternalTargets(form, map[readOccurrence])) {
          const set = form.extReaders[target]!;
          set.delete(id);
          journalCall(form, UNDO, () => set.add(id));
        }
  }
}
