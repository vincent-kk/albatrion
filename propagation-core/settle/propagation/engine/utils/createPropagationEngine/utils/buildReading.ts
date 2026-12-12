import type { OccurrenceRef, Reading } from '../../../../../types/engineContract/formEngine';
import { ARRAY, LEAF } from '../../../../constants/occurrenceKinds';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import { isMisfit } from '../../../../utils/readings/isMisfit';
import { readExtent } from '../../../../utils/readings/readExtent';
import { isSameReading } from './isSameReading';
import { readChildren } from './lifetimes/readChildren';
import { readFacts } from './lifetimes/readFacts';
import { readRef } from './lifetimes/readRef';
import { readSegments } from './lifetimes/readSegments';
import { readSourcePair } from './readSourcePair';
import { readFieldOutput } from './readFieldOutput';
import { readAssembledSource } from './sources/readAssembledSource';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Build the reading of a live lifetime at the current boundary (contract `Reading`): the static
 * facts of its compiled edge (an item field's through its template), its current address, its published value, its
 * output as it appears in its parent's output (an empty container or string is omitted below the root, MODEL 140), its
 * stored source and extras (MODEL 126), its flags (the static part joined with each flag expression's solved value,
 * MODEL 38), its required and misfit marks, an array's extent as `itemCount`, and its live children in layout
 * order (an array's items in position order, MODEL 86). An object's previous child list is kept while no field's
 * liveness flipped in the operation (an object's layout changes only by liveness), else when its content is equal; an
 * array's previous list is kept unless its membership changed in this operation (`Form.itemsAt`), else when its content
 * is equal: every field of the compiled scope is live, and an operation that changes an array's membership changes its
 * source or value, so lists it as a candidate, and begins its new items' lifetimes. The previous address is kept when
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
  const cells = facts.flagCells;
  const map = form.inst[id];
  const value = form.published[id];
  // An array with an item template shows its items' sources and has no extras here (readSourcePair gives none to an array).
  const [source, extras] = form.kind[id] === ARRAY && form.tmpl[id].template[form.local[id]] !== null
    ? [readAssembledSource(state, form, id), undefined] : readSourcePair(state, form, id, ref);
  const previous = state.readings[ref];
  const childRefs = form.kind[id] === LEAF ? null : liveChildren(state, form, id, previous?.childRefs);
  const segments = keepSegments(previous?.segments, readSegments(state, form, id));
  const reading: Reading = {
    edge: facts.edge, selections: facts.selections, kinds: facts.kinds, hasTypeConflict: false,
    segments, parentRef: id === 0 ? undefined : toOccurrenceRef(readRef(state, form, form.parent[id])), strategy: facts.strategy,
    value, output: readFieldOutput(form, id), source, extras, itemCount: form.kind[id] === ARRAY ? readExtent(form, id) : 0,
    isVisible: facts.flags.visible && (cells.visible < 0 || form.solved[map[cells.visible]] === true),
    isReadOnly: facts.flags.readOnly || (cells.readOnly >= 0 && form.solved[map[cells.readOnly]] === true),
    isDisabled: facts.flags.disabled || (cells.disabled >= 0 && form.solved[map[cells.disabled]] === true),
    isRequired: facts.isRequired, isMisfit: isMisfit(form, id), childRefs,
  };
  return previous && previous.segments === segments && isSameReading(previous, reading) ? previous : Object.freeze(reading);
}

function liveChildren(state: EngineState, form: Form, id: number, previous: readonly OccurrenceRef[] | null | undefined): readonly OccurrenceRef[] {
  if (previous && (form.kind[id] === ARRAY ? form.itemsAt[id] !== form.operation : !form.flipped.length)) return previous;
  const refs: OccurrenceRef[] = [];
  for (const child of readChildren(form, id)) if (form.live[child] && state.refGen[child] === form.gen[child]) refs.push(state.refOf[child]);
  let isSame = previous?.length === refs.length;
  for (let i = 0; isSame && i < refs.length; i++) isSame = previous![i] === refs[i];
  return isSame ? previous! : Object.freeze(refs);
}

function keepSegments(previous: readonly (string | number)[] | undefined, next: readonly (string | number)[]): readonly (string | number)[] {
  if (!previous || previous === next) return next;
  return previous.length === next.length && previous.every((segment, i) => segment === next[i]) ? previous : Object.freeze(next);
}
