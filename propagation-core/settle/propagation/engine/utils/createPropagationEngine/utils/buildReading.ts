import type { OccurrenceRef, Reading } from '../../../../../types/engineContract/formEngine';
import { LEAF } from '../../../../constants/occurrenceKinds';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import { isMisfit } from '../../../../utils/readings/isMisfit';
import { isEmptyOutput } from '../../../../utils/values/isEmptyOutput';
import { isSameReading } from './isSameReading';
import { readSourcePair } from './readSourcePair';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Build the reading of a live field at the current boundary (plan-3 section 4, corrections 12 and 13): the static facts
 * of its compiled edge, its published value, its output as it appears in its parent's output (an empty container or
 * string is omitted below the root, MODEL 140), its stored source and extras (MODEL 126), its flags (the static part
 * joined with each flag expression's solved value, MODEL 112, 116), its required and misfit marks and its live
 * children in layout order. A previous reading's child list is kept while no field's liveness flipped in the operation
 * (the layout of a plain form changes only by liveness), else when its content is equal. The previous reading itself is
 * returned when every member is the same (correction I1: `read` returns the same object while no member changed).
 * @param state - The engine state; reads the form, the compiled facts and the previous reading.
 * @param form - The core state of the mounted form.
 * @param id - A live field occurrence.
 * @returns A frozen reading; never mutated afterwards.
 */
export function buildReading(state: EngineState, form: Form, id: number): Reading {
  const facts = state.compiled.fields[id];
  const cells = facts.flagCells;
  const value = form.published[id];
  const [source, extras] = readSourcePair(state, form, id);
  const previous = state.readings[id];
  const childRefs = form.kind[id] === LEAF ? null : liveChildren(form, id, previous?.childRefs);
  const reading: Reading = {
    edge: facts.edge, selections: facts.selections, kinds: facts.kinds, hasTypeConflict: false,
    segments: facts.segments, parentRef: id === 0 ? undefined : toOccurrenceRef(form.parent[id]), strategy: facts.strategy,
    value, output: id === 0 || !isEmptyOutput(value) ? value : undefined, source, extras, itemCount: 0,
    isVisible: facts.flags.visible && (cells.visible < 0 || form.solved[cells.visible] === true),
    isReadOnly: facts.flags.readOnly || (cells.readOnly >= 0 && form.solved[cells.readOnly] === true),
    isDisabled: facts.flags.disabled || (cells.disabled >= 0 && form.solved[cells.disabled] === true),
    isRequired: facts.isRequired, isMisfit: isMisfit(form, id), childRefs,
  };
  return previous && isSameReading(previous, reading) ? previous : Object.freeze(reading);
}

function liveChildren(form: Form, id: number, previous: readonly OccurrenceRef[] | null | undefined): readonly OccurrenceRef[] {
  if (previous && !form.flipped.length) return previous;
  const refs = form.graph.children[id].filter((child) => form.live[child]).map(toOccurrenceRef);
  return previous && previous.length === refs.length && previous.every((ref, i) => ref === refs[i]) ? previous : Object.freeze(refs);
}
