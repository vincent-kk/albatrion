import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether an array's output loses the empty positions at its end: the last declaration that applies and states
 * `omitTrailingEmpty` for the field turns it on.
 * @param state - The state; reads the setting of the field.
 * @param id - A field occurrence.
 * @returns The setting; it says nothing about a value that is no array.
 */
export function trimsOutput(state: FormReading, id: number): boolean {
  const selected = state.selectionAt[id] && readSelection(state, id);
  return selected
    ? selected.omitTrailingEmpty === true
    : state.template[id].omitTrailingEmpty?.has(state.local[id]) === true;
}
