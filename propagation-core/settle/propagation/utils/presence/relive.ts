import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../cells/markChanged';
import { setLeaf } from '../cells/setLeaf';
import { enqueue } from '../queue/enqueue';
import { markRuleTouched } from '../queue/markRuleTouched';
import { readAccepted } from '../readings/readAccepted';
import { admitInstance } from './admitInstance';
import { isEligible } from './isEligible';
import { reliveGroup } from './reliveGroup';

/**
 * Recompute a field's liveness from its parent and gates; on a change, update its read value and its subtree.
 * Appearance makes a derived field stale and opens a default opportunity; departure keeps the source. A field
 * is live only if it is the first eligible declaration at its address. A virtual group is delegated to
 * `reliveGroup`.
 *
 * @param form - the mounted form; journals liveness, writes flip stamps and lists, queues derived leaves and
 * admits the instance at its address when it turns live.
 * @param id - an occurrence id, whose parent's liveness is already settled.
 */
export function relive(form: Form, id: number) {
  if (form.kind[id] === VIRTUAL) return reliveGroup(form, id);
  const T = form.tmpl[id];
  const l = form.local[id];
  const m = form.inst[id];
  const up = form.parent[id];
  let on = (up < 0 || form.live[up]) && isEligible(form, T, l, m);
  // The first selected declaration at an address supplies the field; a later one of another node type does not.
  const before = T.twinsBefore[l];
  if (on && before !== null)
    for (let i = 0; i < before.length; i++)
      if (isEligible(form, T, before[i], m)) on = false;
  const after = T.twinsAfter[l];
  if (on === form.live[id]) {
    if (after !== null)
      for (let i = 0; i < after.length; i++) relive(form, m[after[i]]);
    return;
  }
  form.journal.push(form.live, id, form.live[id]);
  form.flipOp[id] = form.operation;
  // MODEL 345, 98 item 6: the first flip since the baseline x0 records x0's liveness and joins the flip list.
  if (form.baseFlipAt[id] < form.baselineOp) {
    form.baseFlipAt[id] = form.operation;
    form.wasLive[id] = form.live[id];
    form.flipped.push(id);
  }
  form.solveFlips.push(id);
  form.live[id] = on;
  if (T.inject[l] !== null) markRuleTouched(form, id);
  const kind = form.kind[id];
  // A field appears only when it was not live at operation entry (x0).
  const appears = on && !form.wasLive[id];
  if (on) {
    if (appears) {
      form.journal.push(form.appearedAt, id, form.appearedAt[id]);
      form.appearedAt[id] = form.operation;
      form.appeared.push(id);
    }
    admitInstance(form, id);
  }
  if (after !== null)
    for (let i = 0; i < after.length; i++) relive(form, m[after[i]]);
  if (kind === LEAF) {
    if (!on) setLeaf(form, id, undefined);
    else if (T.formula[l]) {
      if (appears) form.forcedAt[id] = form.revision;
      else
        setLeaf(form, id, readAccepted(form, id, form.stored[form.slot[id]]));
      enqueue(form, id);
    } else
      setLeaf(form, id, readAccepted(form, id, form.stored[form.slot[id]]));
    return;
  }
  if (!on && !T.produced[l]) {
    form.journal.push(form.solved, id, form.solved[id]);
    form.solved[id] = undefined;
  }
  markChanged(form, id);
  if (kind === ARRAY) {
    for (const item of form.items[id]!) relive(form, item);
    return;
  }
  const children = T.children[l];
  for (let i = 0; i < children.length; i++) relive(form, m[children[i]]);
  const groups = T.groups[l];
  for (let i = 0; i < groups.length; i++) reliveGroup(form, m[groups[i]]);
}
