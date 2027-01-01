import type { State } from '../../../../../../structures/state/types/state';
import { readFormerLayout } from './readFormerLayout';
import { hasSameChoices } from './hasSameLayout/hasSameChoices';

/**
 * Tell whether a live row already shows what another row of its template showed. Only the coordinates where two rows can
 * differ are compared: what a condition, a selection or the data decides, the rows of inner arrays and opened recursions.
 * Every other field shows with its parent.
 * @param state - The state after the input was installed; read only.
 * @param row - The row as it is.
 * @param occupant - The other row, as it was before the input.
 * @returns Whether the two layouts are equal.
 */
export function hasSameLayout(
  state: State,
  row: number,
  occupant: number,
): boolean {
  return (
    state.live[row] === readFormerLayout(state, occupant) &&
    hasSameChoices(state, state.instanceMap[row], state.instanceMap[occupant])
  );
}
