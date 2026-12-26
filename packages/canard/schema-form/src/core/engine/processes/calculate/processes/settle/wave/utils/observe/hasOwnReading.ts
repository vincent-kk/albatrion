import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';

/**
 * Tell whether a field has a value of its own, whatever its output leaves out. A container that only shows `{}` or
 * `[]` to its input has none.
 * @param state - The state; reads the solved values and the sources.
 * @param id - A live field occurrence.
 * @returns False when the field reads as absent.
 */
export function hasOwnReading(state: State, id: number): boolean {
  return state.kind[id] === LEAF
    ? state.solved[id] !== undefined
    : !isOwnValue(state, id, undefined);
}
