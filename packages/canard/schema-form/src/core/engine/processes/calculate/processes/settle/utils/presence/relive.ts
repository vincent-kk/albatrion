import { ARRAY, LEAF, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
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
 * @param state - the mounted form; journals liveness, writes flip stamps and lists, queues derived leaves and
 * admits the instance at its address when it turns live.
 * @param id - an occurrence id, whose parent's liveness is already settled.
 */
export function relive(state: State, id: number) {
  if (state.kind[id] === VIRTUAL) return reliveGroup(state, id);
  const parent = state.parent[id];
  const expanded = state.graph.hasRecursiveLayout && (parent < 0 || state.live[parent])
    && expandPropertyRegion(state, id, state.stored[state.slot[id]]);
  const template = state.template[id];
  const localIndex = state.local[id];
  const instanceMap = state.instanceMap[id];
  const on = isLiveAt(state, template, localIndex, instanceMap, state.parent[id]);
  const after = template.twinsAfter[localIndex];
  if (on === state.live[id]) {
    if (on && expanded) reliveChildren(state, template.children[localIndex], instanceMap);
    if (after !== null) reliveChildren(state, after, instanceMap);
    return;
  }
  recordFlip(state, id, on);
  if (template.injectionRules?.has(localIndex)) markRuleTouched(state, id);
  const kind = state.kind[id];
  const appears = admitLive(state, id, on);
  if (template.flagNames) reliveSelectedFlags(state, id, on);
  if (template.rawReaders) enqueueRawReaders(state, state.slot[id]);
  if (after !== null) reliveChildren(state, after, instanceMap);
  if (kind === LEAF) return rereadLeaf(state, id, on, appears);
  if (!on && !template.produced[localIndex]) {
    journalWrite(state, state.solved, id, state.solved[id]);
    state.solved[id] = undefined;
  }
  markChanged(state, id);
  if (kind === ARRAY) {
    for (const item of state.items[id]!) relive(state, item);
    return;
  }
  const children = template.children[localIndex];
  reliveChildren(state, children, instanceMap);
  const groups = template.groups[localIndex];
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) reliveGroup(state, instanceMap[groups[groupIndex]]);
}

/** Recompute each child newly reached by its parent's liveness. */
function reliveChildren(state: State, children: readonly number[], map: readonly number[]): void {
  for (const child of children) relive(state, map[child]);
}
