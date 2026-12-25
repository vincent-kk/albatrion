import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { isStoredWhole } from '../../../../../structures/state/utils/readings/isStoredWhole';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readSourcePair } from '../readSourcePair';
import { keepEqualSource } from './keepEqualSource';

/**
 * Read the source a field holds as part of an array with an item template (the
 * product's `FieldNode.source` of such an array): a leaf or an array with no item template, its stored value; an
 * array whose slot holds a list, its items' sources in position order, undefined at a vacant position; an object whose slot holds a record, its
 * undeclared keys in stored order then its declared children's sources in declared order, an absent one omitted; any
 * other stored value as it is, so an object with no presence is absent whatever its children hold (the
 * branch address holds object presence). A container keeps
 * its assembled source by ref until `markSourceAncestors` marks it stale; a reassembled one equal in content to the previous
 * one returns the previous object (`keepEqualSource`), so an unchanged item keeps its entry by identity.
 * @param engineState - The engine state; reads and refreshes `assembled` and `staleSources`.
 * @param state - The core state; read only.
 * @param id - A live field occurrence that holds a lifetime.
 * @returns The assembled source, the same object while nothing below changed.
 */
export function readAssembledSource(engineState: EngineState, state: State, id: number): unknown {
  const stored = state.stored[state.slot[id]];
  const kind = state.kind[id];
  if (isStoredWhole(state, id)) return stored;
  const ref = readRef(engineState, state, id);
  const held = ref >= 0 ? engineState.assembled.get(ref) : undefined;
  if (held !== undefined && !engineState.staleSources.has(ref)) return held[0];
  let next: unknown = stored;
  if (kind === ARRAY && Array.isArray(stored)) {
    const items = state.items[id]!;
    const list = new Array<unknown>(state.members[id]);
    for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex] = readAssembledSource(engineState, state, resolveLiveItem(state, items[listIndex]));
    next = list;
  }
  else if (kind !== ARRAY && isPlainObject(stored)) {
    const out: Record<string, unknown> = { ...readSourcePair(engineState, state, id, ref)[1] };
    const byKey = state.template[id].childByKey[state.local[id]]!;
    for (const [name, list] of byKey) {
      const child = pickLive(state, state.instanceMap[id], list);
      // A key the object holds for a hidden field is what the form shows there.
      if (!state.live[child] && hasOwnProperty(out, name)) continue;
      const value = state.kind[child] === VIRTUAL ? undefined : readAssembledSource(engineState, state, child);
      if (value !== undefined) setDataProperty(out, name, value);
    }
    next = out;
  }
  const kept = held !== undefined ? keepEqualSource(held[0], next) : next;
  if (ref >= 0) {
    engineState.assembled.set(ref, [kept]);
    engineState.staleSources.delete(ref);
  }
  return kept;
}

/** The live occurrence among a name's alternative children, else the first. */
function pickLive(state: State, map: number[], list: readonly number[]): number {
  let child = map[list[0]];
  for (const occurrence of list) if (state.live[map[occurrence]]) child = map[occurrence];
  return child;
}
