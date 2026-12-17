import type { EngineState } from '../../../../structures/state/types/engineState';
import type { FieldFacts } from '../../../../structures/graph/types/compiledForm';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Read the compiled facts of a field occurrence through its template: an item instance's id lies beyond the compiled
 * fields, so its facts are those of its local occurrence in the template it instantiates.
 * @param state - The engine state; reads the compiled facts.
 * @param form - The core state.
 * @param id - A field occurrence.
 * @returns The field's facts; an item field's `segments` are relative to its item's root.
 */
export function readFacts(state: EngineState, form: Form, id: number): FieldFacts {
  return state.compiled.facts.get(form.template[id])![form.local[id]];
}
