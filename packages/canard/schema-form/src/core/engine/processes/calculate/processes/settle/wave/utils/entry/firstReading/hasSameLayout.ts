import {
  ARRAY,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { readRegion } from '../../../../../../structures/state/utils/address/readRegion';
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
  return (
    state.live[row] === readFormerLayout(state, occupant) &&
    hasSameChoices(state, state.instanceMap[row], state.instanceMap[occupant])
  );
}
/** Compare what one instance shows with what another one of its template showed. */
function hasSameChoices(
  state: State,
  map: InstanceMap,
  others: InstanceMap,
): boolean {
  return state.contentTemplate[map[0]].layoutChoices!.every((local) => {
    const id = map[local];
    const former = others[local];
    const region = readRegion(state, id);
    const formerRegion = readRegion(state, former);
    if (!region !== !formerRegion) return false;
    if (region && !hasSameChoices(state, region, formerRegion!)) return false;
    const shown =
      state.kind[id] === SELECTION ? state.solved[id] : state.live[id];
    if (shown !== readFormerLayout(state, former)) return false;
    return state.kind[id] !== ARRAY || hasSameRows(state, id, former);
  });
}
/** Compare the rows of an inner array with those at their positions. Rows only the other array had show nowhere. */
function hasSameRows(state: State, array: number, former: number): boolean {
  const items = state.items[array]!;
  const others = state.items[former]!;
  return items.every(
    (item, index) =>
      state.template[item] === state.template[others[index]] &&
      hasSameLayout(state, item, others[index]),
  );
}
