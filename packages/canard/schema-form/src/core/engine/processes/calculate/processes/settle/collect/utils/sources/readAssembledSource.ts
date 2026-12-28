import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findSourceChild } from '../../../../../structures/state/utils/readings/findSourceChild';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readSourcePair } from '../readSourcePair';
import { keepEqualSource } from './keepEqualSource';

/**
 * Read the source a field holds as part of an array with an item template (the product's `FieldNode.source` of such an
 * array). It is what the address of the field holds itself. A list has the sources of its rows in position order, undefined
 * at a vacant position; an object has its undeclared keys in stored order, then the sources of its declared children in
 * declared order, an absent one omitted. Any other value is as it is stored: a leaf's, an object that another type of the
 * address divides, and that of an object without presence, whatever its children hold.
 * A container keeps its assembled source by ref until `markSourceAncestors` marks it stale; a reassembled one equal in
 * content to the previous one returns the previous object (`keepEqualSource`), so an unchanged item keeps its entry by
 * identity.
 * @param engineState - The engine state; reads and refreshes `assembled` and `staleSources`.
 * @param state - The core state; read only.
 * @param id - A field: one that shows and holds a lifetime, or a hidden child of a row, whose source its row shows.
 * @returns The assembled source, the same object while nothing below changed.
 */
export function readAssembledSource(engineState: EngineState, state: State, id: number): unknown {
  const own = state.ownRows[state.slot[id]];
  if (own !== undefined) return own;
  const stored = state.stored[state.slot[id]];
  // Every row of a changed list is asked, so a plain value answers before its layout is looked up.
  if (state.kind[id] === LEAF && (!state.selectionAt[id] || typeof stored !== 'object')) return stored;
  const ref = readRef(engineState, state, id);
  const held = ref >= 0 ? engineState.assembled.get(ref) : undefined;
  if (held !== undefined && !engineState.staleSources.has(ref)) return held[0];
  const layout = findSourceLayout(state, id);
  const kind = state.kind[layout];
  let next: unknown = stored;
  if (kind === ARRAY && Array.isArray(stored)) {
    const items = state.items[layout]!;
    const list = new Array<unknown>(state.members[layout]);
    for (let listIndex = 0; listIndex < list.length; listIndex++) {
      const row = resolveLiveItem(state, items[listIndex]);
      // A row no declaration in effect offers is the list's own, so what a field of another type kept there is not shown.
      list[listIndex] = state.live[id] && !state.live[row] && !isReservedName(state, row)
        ? state.ownRows[state.slot[row]]
        : readAssembledSource(engineState, state, row);
    }
    next = list;
  }
  // While another type shows over an object, what is stored is what the address holds itself.
  else if (kind === OBJECT && isPlainObject(stored) && (layout === id || !state.live[id])) {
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
