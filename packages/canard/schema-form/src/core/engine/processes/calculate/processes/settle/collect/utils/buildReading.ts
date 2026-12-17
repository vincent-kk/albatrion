import type { Reading } from '../../../../structures/contract/types/formEngine';
import { ARRAY, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { readPresentation } from './buildReading/readPresentation';
import { readKinds } from './buildReading/readKinds';
import { readLiveChildren } from './buildReading/readLiveChildren';
import { isMisfit } from '../../../../structures/state/utils/readings/isMisfit';
import { readExtent } from '../../../../structures/state/utils/readings/readExtent';
import { isSameReading } from './isSameReading';
import { readFacts } from '../../utils/lifetimes/readFacts';
import { readRef } from '../../utils/lifetimes/readRef';
import { readRequired } from '../../utils/lifetimes/readRequired';
import { readSegments } from '../../utils/lifetimes/readSegments';
import { readSourcePair } from './readSourcePair';
import { readFieldOutput } from '../../utils/lifetimes/readFieldOutput';
import { readAssembledSource } from './sources/readAssembledSource';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';

/**
 * Build the reading of a live lifetime at the current boundary (contract `Reading`): the static
 * facts of its compiled edge (an item field's through its template), its current address, its published value, its
 * output as it appears in its parent's output (an empty container or string is omitted below the root, MODEL 140), its
 * stored source and extras (MODEL 126), its flags (the static part joined with each flag expression's solved value,
 * MODEL 38), its required and misfit marks, an array's extent as `itemCount`, and its live children in layout
 * order (an array's items in position order, MODEL 86). Rebuild a child list when a direct child lifetime changes or
 * an array's membership changes (`Form.itemsAt`), and retain the previous list when its refs still agree. The previous address is kept when
 * equal in content. The previous reading itself is returned when every member is the same (the identity promise
 * of contract `Reading`: a reading is a new object exactly when it differs).
 * @param state - The engine state; reads the compiled facts, the refs and the previous reading.
 * @param form - The core state of the mounted form.
 * @param id - A live field occurrence.
 * @param ref - The lifetime it holds.
 * @returns A frozen reading; never mutated afterwards.
 */
export function buildReading(state: EngineState, form: Form, id: number, ref: number): Reading {
  const facts = readFacts(state, form, id);
  const selected = form.template[id].selections?.has(form.local[id]) ? readSelection(form, id) : undefined;
  const value = form.published[id];
  // An installed item list shows its members' sources. A rejected record takes the ordinary own-source path.
  const [source, extras] = form.kind[id] === ARRAY && Array.isArray(form.stored[form.slot[id]]) && form.template[id].template[form.local[id]] !== null
    ? [readAssembledSource(state, form, id), undefined] : readSourcePair(state, form, id, ref);
  const previous = state.readings[ref];
  const groups = selected?.activeGatedBranches;
  const kinds = selected?.kinds ?? facts.kinds;
  const childRefs = form.kind[id] === LEAF ? null : readLiveChildren(state, form, id, previous?.childRefs);
  const segments = keepSegments(previous?.segments, readSegments(state, form, id));
  const { isVisible, isReadOnly, isDisabled, isRequired } = readPresentation(
    form, id, facts, selected, form.graph.hasRecursiveLayout ? readRequired(state, form, id, facts.isRequired) : facts.isRequired,
  );
  const reading: Reading = {
    edge: selected?.edge ?? facts.edge, typedEdge: selected?.typedEdge, selections: selected?.selections ?? facts.selections,
    kinds: previous && previous.kinds !== kinds ? readKinds(previous.kinds, kinds) : kinds, hasTypeConflict: selected?.hasTypeConflict ?? false,
    conflict: selected?.conflict, activeGatedBranches: groups && isDeepSame(previous?.activeGatedBranches, groups) ? previous?.activeGatedBranches : groups,
    segments, parentRef: id === 0 ? undefined : toOccurrenceRef(readRef(state, form, form.parent[id])), strategy: facts.strategy,
    value, output: readFieldOutput(form, id), source, extras, itemCount: form.kind[id] === ARRAY ? readExtent(form, id) : 0,
    isVisible, isReadOnly, isDisabled, isRequired,
    isMisfit: isMisfit(form, id), childRefs,
  };
  return previous && previous.segments === segments && isSameReading(previous, reading) ? previous : Object.freeze(reading);
}

function keepSegments(previous: readonly (string | number)[] | undefined, next: readonly (string | number)[]): readonly (string | number)[] {
  if (!previous || previous === next) return next;
  return previous.length === next.length && previous.every((segment, index) => segment === next[index]) ? previous : Object.freeze(next);
}
