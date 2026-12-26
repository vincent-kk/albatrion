import { K_NULL } from '../../../contract/utils/kinds/kindBits';
import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether an object or a list accepts null as its value, by the kinds the declarations that apply now give it.
 * @param state - The state; reads the kinds of the field.
 * @param id - A field occurrence.
 * @returns Whether the field is a container that can hold null.
 */
export function acceptsNullContainer(state: FormReading, id: number): boolean {
  if (state.kind[id] !== ARRAY && state.kind[id] !== OBJECT) return false;
  const selected = state.selectionAt[id] && readSelection(state, id);
  return ((selected ? selected.accept : state.acceptAt[id]) & K_NULL) !== 0;
}
