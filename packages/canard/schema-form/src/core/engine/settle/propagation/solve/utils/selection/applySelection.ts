import { updateSelectedLeaf } from './updateSelectedLeaf';
import { LEAF } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { relive } from '../../../utils/presence/relive';
import { verify } from '../verify';
import { readSelection } from '../../../utils/selections/readSelection';
import { settleSelectedFacts } from '../../../utils/selections/settleSelectedFacts';
import { updateLoadProtection } from './updateLoadProtection';
import { updateSelectedFlags } from './updateSelectedFlags';
import { updateSelectedRequired } from './updateSelectedRequired';
import { storeExitBaseline } from './storeExitBaseline';

/**
 * Settle an address's selected facts and dispatch changes to the rules that read them.
 * @param form - The form currently solving.
 * @param id - The mounted selection occurrence.
 */
export function applySelection(form: Form, id: number): void {
  const plan = form.template[id].selections!.get(form.local[id])!;
  const instance = form.instanceMap[id];
  const before = readSelection(form, instance[plan.twins[0]]) ?? plan.initial;
  const after = settleSelectedFacts(form, id, plan);
  verify(form, id);
  if (before === after) return;
  if (before.field >= 0) storeExitBaseline(form, instance[before.field], before.exit);
  journalWrite(form, form.solved, id, form.solved[id]);
  form.solved[id] = after;
  if (before.field !== after.field) relive(form, instance[plan.twins[0]]);
  const field = after.field < 0 ? -1 : instance[after.field];
  if (form.loading && (before.field !== after.field || before.accept !== after.accept || before.derived !== after.derived))
    updateLoadProtection(form, instance[plan.twins[0]], field, after);
  updateSelectedFlags(form, instance, before, after);
  if (after.field < 0) return;
  const next = instance[after.field];
  if (!form.live[next]) return;
  updateSelectedRequired(form, next, before.requiredNames, after.requiredNames);
  if (form.kind[next] === LEAF) updateSelectedLeaf(form, next, before, after);
  form.readingCandidates?.add(next);
}
