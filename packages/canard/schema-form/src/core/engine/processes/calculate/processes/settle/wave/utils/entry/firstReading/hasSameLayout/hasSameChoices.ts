import { ARRAY, SELECTION } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { readRegion } from '../../../../../../../structures/state/utils/address/readRegion';
import { readFormerLayout } from '../readFormerLayout';
import { hasSameLayout } from '../hasSameLayout';

/** Compare what one instance shows with what another one of its template showed. */
export function hasSameChoices(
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
