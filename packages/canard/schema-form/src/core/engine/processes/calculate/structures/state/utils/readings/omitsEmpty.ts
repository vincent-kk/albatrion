import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether an empty value of a field leaves the output. The position in the data decides, not the declaration: a
 * direct array item keeps its empty value and any other field omits it. The last setting the declarations that
 * apply state for the field itself wins and reaches no descendant.
 * @param state - The state; reads the parent's kind and the setting of the field.
 * @param id - A field occurrence.
 * @returns True when `''`, `{}` and `[]` are omitted at the field.
 */
export function omitsEmpty(state: FormReading, id: number): boolean {
  const selected = state.selectionAt[id] && readSelection(state, id);
  return (
    (selected
      ? selected.omitEmpty
      : state.template[id].omitEmpty?.get(state.local[id])) ??
    state.kind[state.parent[id]] !== ARRAY
  );
}
