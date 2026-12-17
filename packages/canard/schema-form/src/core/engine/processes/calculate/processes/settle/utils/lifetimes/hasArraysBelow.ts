import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Tell from the compiled graph whether a field's subtree, itself included, holds an array field: only then can an
 * operation scoped there begin or end item lifetimes, so only then are the lifetimes below it compared.
 * @param state - The engine state; reads the compiled marks.
 * @param form - The core state.
 * @param id - A field occurrence.
 */
export function hasArraysBelow(state: EngineState, form: Form, id: number): boolean {
  return state.compiled.arraysBelow.get(form.template[id])![form.local[id]];
}
