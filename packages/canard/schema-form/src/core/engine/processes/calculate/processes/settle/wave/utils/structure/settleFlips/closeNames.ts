import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { listFields } from '../../../../utils/install/listFields';
import { isEligible } from '../relive/isEligible';
import { readReach } from '../relive/readReach';

/**
 * Note the names that begin to apply while a list shows at their address (`SettlementWork.closedNames`).
 * @param state - The state after a layout step.
 * @param id - A list that begins to show its value.
 */
export function closeNames(state: State, id: number): void {
  const names = readSelection(state, id)?.byValue?.names;
  if (!names) return;
  // Without names the layout is another one of the address, such as the place without children.
  const object = state.instanceMap[id][names.field];
  if (state.kind[object] === OBJECT && readReach(state, object) >= 0) closeBelow(state, object);
}

/** Note every name that applies below an object, and on below the objects among them. */
function closeBelow(state: State, object: number): void {
  for (const first of listFields(state, object)) {
    const map = state.instanceMap[first];
    const local = readSelection(state, first)?.field ?? state.local[first];
    if (local < 0 || !isEligible(state, state.template[first], local, map))
      continue;
    state.work.closedNames.add(state.slot[first]);
    if (state.kind[map[local]] === OBJECT) closeBelow(state, map[local]);
  }
}
