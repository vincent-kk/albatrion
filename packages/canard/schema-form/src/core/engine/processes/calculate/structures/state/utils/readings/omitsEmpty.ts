import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';

/**
 * Tell whether an empty value of a field leaves the output. The position in the data decides, not the declaration: a
 * direct array item keeps its empty value and any other field omits it. A setting stated for the field itself wins
 * and reaches no descendant.
 * @param state - The state; reads the parent's kind and the options of the compiled template.
 * @param id - A field occurrence.
 * @returns True when `''`, `{}` and `[]` are omitted at the field.
 */
export function omitsEmpty(
  state: Pick<FormReading, 'parent' | 'kind' | 'template' | 'local'>,
  id: number,
): boolean {
  return (
    state.template[id].omitEmpty?.get(state.local[id]) ??
    state.kind[state.parent[id]] !== ARRAY
  );
}
