import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { reliveSelectedFlags } from '../selections/reliveSelectedFlags';
import { enqueueRawReaders } from '../selections/enqueueRawReaders';
import { markChanged } from '../cells/markChanged';
import { markRuleTouched } from '../queue/markRuleTouched';
import { admitLive } from './relive/admitLive';
import { isLiveAt } from './relive/isLiveAt';
import { recordFlip } from './relive/recordFlip';
import { rereadLeaf } from './relive/rereadLeaf';
import { reliveGroup } from './reliveGroup';
import { journalWrite } from '../journal/journalWrite';
import { expandPropertyRegion } from '../instances/expandPropertyRegion';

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
  const parent = form.parent[id];
  const expanded = form.graph.hasRecursiveLayout && (parent < 0 || form.live[parent])
    && expandPropertyRegion(form, id, form.stored[form.slot[id]]);
  const T = form.tmpl[id];
  const l = form.local[id];
  const m = form.inst[id];
  const on = isLiveAt(form, T, l, m, form.parent[id]);
  const after = T.twinsAfter[l];
  if (on === form.live[id]) {
    if (on && expanded) reliveChildren(form, T.children[l], m);
    if (after !== null) reliveChildren(form, after, m);
    return;
  }
  recordFlip(form, id, on);
  if (T.inject[l] !== null || T.injectionRules?.has(l)) markRuleTouched(form, id);
  const kind = form.kind[id];
  const appears = admitLive(form, id, on);
  if (T.flagNames) reliveSelectedFlags(form, id, on);
  if (T.rawReaders) enqueueRawReaders(form, form.slot[id]);
  if (after !== null) reliveChildren(form, after, m);
  if (kind === LEAF) return rereadLeaf(form, id, on, appears);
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
  reliveChildren(form, children, m);
  const groups = T.groups[l];
  for (let i = 0; i < groups.length; i++) reliveGroup(form, m[groups[i]]);
}

/** Recompute each child newly reached by its parent's liveness. */
function reliveChildren(form: Form, children: readonly number[], map: readonly number[]): void {
  for (const child of children) relive(form, map[child]);
}
