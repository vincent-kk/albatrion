import {
  ARRAY,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { readFormerLayout } from './readFormerLayout';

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
  if (state.live[row] !== readFormerLayout(state, occupant)) return false;
  const template = state.template[row];
  return template.layoutChoices!.every((local) => {
    const id = state.instanceMap[row][local];
    const former = state.instanceMap[occupant][local];
    if (state.template[id] !== state.template[former]) return false;
    if (state.template[id] !== template)
      return hasSameLayout(state, id, former);
    const shown =
      state.kind[id] === SELECTION ? state.solved[id] : state.live[id];
    if (shown !== readFormerLayout(state, former)) return false;
    return state.kind[id] !== ARRAY || hasSameRows(state, id, former);
  });
}
/** Compare the rows of two inner arrays position by position. */
function hasSameRows(state: State, array: number, former: number): boolean {
  const items = state.items[array]!;
  const others = state.items[former]!;
  return (
    items.length === others.length &&
    state.members[array] === state.members[former] &&
    items.every(
      (item, index) =>
        state.template[item] === state.template[others[index]] &&
        hasSameLayout(state, item, others[index]),
    )
  );
}
