import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Begin the lifetime of a live field occurrence (the contract's `OccurrenceRef`: never reused): a field of the form's
 * own graph uses its occurrence id on first admission. Subsequent admissions and item fields use fresh refs.
 * @param state - The engine state; records the ref both ways and advances `nextRef` for an item field.
 * @param form - The core state.
 * @param id - A live field occurrence holding no admitted lifetime.
 * @returns The new ref.
 */
export function admitLifetime(state: EngineState, form: Form, id: number): number {
  const ref = toOccurrenceRef(form.template[id] === form.graph && state.refOf[id] === undefined ? id : state.nextRef++);
  state.refOf[id] = ref;
  state.refGen[id] = form.gen[id];
  state.idOf[ref] = id;
  return ref;
}
