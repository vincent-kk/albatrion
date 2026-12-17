import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { ARRAY, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import { isStoredWhole } from '../../../../../structures/state/utils/readings/isStoredWhole';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readSourcePair } from '../readSourcePair';
import { keepEqualSource } from './keepEqualSource';
import { readRawSource } from './readRawSource';

/**
 * Read the source a field holds as part of an array with an item template (MODEL 126 "the installed array", 401-402;
 * the product's `FieldNode.source` of such an array): a leaf or an array with no item template, its stored value; an
 * array whose slot holds a list, its items' sources in position order; an object whose slot holds a record, its
 * undeclared keys in stored order then its declared children's sources in declared order, an absent one omitted; any
 * other stored value as it is, so an object with no presence is absent whatever its children hold (MODEL 126: the
 * branch address holds object presence). A container keeps
 * its assembled source by ref until `markSourceAncestors` marks it stale; a reassembled one equal in content to the previous
 * one returns the previous object (`keepEqualSource`), so an unchanged item keeps its entry by identity.
 * @param state - The engine state; reads and refreshes `assembled` and `staleSources`.
 * @param form - The core state; read only.
 * @param id - A live field occurrence that holds a lifetime.
 * @returns The assembled source, the same object while nothing below changed.
 */
export function readAssembledSource(state: EngineState, form: Form, id: number): unknown {
  const source = form.stored[form.slot[id]];
  const stored = source === undefined ? readRawSource(form, id) : source;
  const kind = form.kind[id];
  if (isStoredWhole(form, id)) return stored;
  const ref = readRef(state, form, id);
  const held = ref >= 0 ? state.assembled[ref] : undefined;
  if (held !== undefined && !state.staleSources.has(ref)) return held[0];
  let next: unknown = stored;
  if (kind === ARRAY && Array.isArray(stored)) {
    const items = form.items[id]!;
    const list = new Array<unknown>(form.members[id]);
    for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex] = readAssembledSource(state, form, items[listIndex]);
    next = list;
  }
  else if (kind !== ARRAY && isPlainObject(stored)) {
    const out: Record<string, unknown> = { ...readSourcePair(state, form, id, ref)[1] };
    const byKey = form.template[id].childByKey[form.local[id]]!;
    for (const [name, list] of byKey) {
      const child = pickLive(form, form.instanceMap[id], list);
      const value = form.kind[child] === VIRTUAL ? undefined : readAssembledSource(state, form, child);
      if (value !== undefined) setDataProperty(out, name, value);
    }
    next = out;
  }
  const kept = held !== undefined ? keepEqualSource(held[0], next) : next;
  if (ref >= 0) {
    state.assembled[ref] = [kept];
    state.staleSources.delete(ref);
  }
  return kept;
}

/** The live occurrence among a name's alternative children, else the first. */
function pickLive(form: Form, map: number[], list: readonly number[]): number {
  let child = map[list[0]];
  for (const occurrence of list) if (form.live[map[occurrence]]) child = map[occurrence];
  return child;
}
