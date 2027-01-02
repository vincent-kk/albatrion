import { K_ARRAY, K_OBJECT } from '../../../contract/utils/kinds/kindBits';
import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether the types in effect leave an object or an array field no value of its own kind: the declarations have no
 * type in common, or only others such as null. The field stays and keeps its source, and nothing below it shows.
 * @param state - The form.
 * @param id - A field occurrence, whose kind is the one it shows.
 * @param facts - The selection to ask about, when it is not the one in effect.
 * @returns Whether the field can read no value of its kind. A leaf is asked only for a type conflict.
 */
export function excludesContainer(
  state: FormReading,
  id: number,
  facts: SelectedFacts | undefined = readSelection(state, id),
): boolean {
  if (!facts) return false;
  if (facts.hasTypeConflict) return true;
  const kind = state.kind[id];
  if (kind === OBJECT) return (facts.accept & K_OBJECT) === 0;
  return kind === ARRAY && (facts.accept & K_ARRAY) === 0;
}
