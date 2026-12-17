import { ARRAY, LEAF, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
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
  const template = form.template[id];
  const localIndex = form.local[id];
  const instanceMap = form.instanceMap[id];
  const on = isLiveAt(form, template, localIndex, instanceMap, form.parent[id]);
  const after = template.twinsAfter[localIndex];
  if (on === form.live[id]) {
    if (on && expanded) reliveChildren(form, template.children[localIndex], instanceMap);
    if (after !== null) reliveChildren(form, after, instanceMap);
    return;
  }
  recordFlip(form, id, on);
  if (template.injectionRules?.has(localIndex)) markRuleTouched(form, id);
  const kind = form.kind[id];
  const appears = admitLive(form, id, on);
  if (template.flagNames) reliveSelectedFlags(form, id, on);
  if (template.rawReaders) enqueueRawReaders(form, form.slot[id]);
  if (after !== null) reliveChildren(form, after, instanceMap);
  if (kind === LEAF) return rereadLeaf(form, id, on, appears);
  if (!on && !template.produced[localIndex]) {
    journalWrite(form, form.solved, id, form.solved[id]);
    form.solved[id] = undefined;
  }
  markChanged(form, id);
  if (kind === ARRAY) {
    for (const item of form.items[id]!) relive(form, item);
    return;
  }
  const children = template.children[localIndex];
  reliveChildren(form, children, instanceMap);
  const groups = template.groups[localIndex];
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) reliveGroup(form, instanceMap[groups[groupIndex]]);
}

/** Recompute each child newly reached by its parent's liveness. */
function reliveChildren(form: Form, children: readonly number[], map: readonly number[]): void {
  for (const child of children) relive(form, map[child]);
}
