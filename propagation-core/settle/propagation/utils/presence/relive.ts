import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../cells/markChanged';
import { markRuleTouched } from '../queue/markRuleTouched';
import { admitLive } from './relive/admitLive';
import { isLiveAt } from './relive/isLiveAt';
import { recordFlip } from './relive/recordFlip';
import { rereadLeaf } from './relive/rereadLeaf';
import { reliveGroup } from './reliveGroup';
import { journalWrite } from '../journal/journalWrite';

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
  const on = isLiveAt(form, T, l, m, form.parent[id]);
  const after = T.twinsAfter[l];
  if (on === form.live[id]) {
    if (after !== null)
      for (let i = 0; i < after.length; i++) relive(form, m[after[i]]);
    return;
  }
  recordFlip(form, id, on);
  if (T.inject[l] !== null) markRuleTouched(form, id);
  const kind = form.kind[id];
  const appears = admitLive(form, id, on);
  if (after !== null)
    for (let i = 0; i < after.length; i++) relive(form, m[after[i]]);
  if (kind === LEAF) return rereadLeaf(form, id, T, l, on, appears);
  if (!on && !T.produced[l]) {
    journalWrite(form, form.solved, id, form.solved[id]);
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
