import { ARRAY } from '../../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../../types/formReading';

/**
 * Read the name or the position of an occurrence in its parent.
 * @param state - The form; read only.
 * @param parent - The parent.
 * @param id - The occurrence.
 * @returns A position in an array, else a name.
 */
export function readStep(
  state: FormReading,
  parent: number,
  id: number,
): string | number {
  return state.kind[parent] === ARRAY
    ? state.pos[id]
    : state.template[id].key[state.local[id]];
}
