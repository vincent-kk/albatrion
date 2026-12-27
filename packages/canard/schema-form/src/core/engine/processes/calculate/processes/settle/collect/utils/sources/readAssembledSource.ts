import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { findSourceChild } from '../../../../../structures/state/utils/readings/findSourceChild';
import { isStoredWhole } from '../../../../../structures/state/utils/readings/isStoredWhole';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readSourcePair } from '../readSourcePair';
import { keepEqualSource } from './keepEqualSource';

/**
 * Read the source a field holds as part of an array with an item template (the
 * product's `FieldNode.source` of such an array): a leaf or an array with no item template, its stored value; an
 * array whose slot holds a list, its items' sources in position order, undefined at a vacant position; an object whose slot holds a record, its
 * undeclared keys in stored order then its declared children's sources in declared order, an absent one omitted; any
 * other stored value as it is, whichever type the field shows (`findSourceLayout`), so an object with no presence is absent whatever its children hold (the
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
  // Every row of a changed list is asked, so a plain value answers before its layout is looked up.
  if (isStoredWhole(state, id) && (!state.selectionAt[id] || typeof stored !== 'object')) return stored;
  const ref = readRef(engineState, state, id);
  const held = ref >= 0 ? engineState.assembled.get(ref) : undefined;
  if (held !== undefined && !engineState.staleSources.has(ref)) return held[0];
  const layout = findSourceLayout(state, id);
  if (isStoredWhole(state, layout)) return stored;
  const kind = state.kind[layout];
  let next: unknown = stored;
  if (kind === ARRAY && Array.isArray(stored)) {
    const items = state.items[layout]!;
    const list = new Array<unknown>(state.members[layout]);
    for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex] = readAssembledSource(engineState, state, resolveLiveItem(state, items[listIndex]));
    next = list;
  }
  else if (kind !== ARRAY && isPlainObject(stored)) {
    const out: Record<string, unknown> = { ...readSourcePair(engineState, state, layout, ref)[1] };
    const byKey = state.template[layout].childByKey[state.local[layout]]!;
    for (const [name, alternatives] of byKey) {
      const child = findSourceChild(state, layout, name, alternatives, out);
      if (child < 0) continue;
      const value = readAssembledSource(engineState, state, child);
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
