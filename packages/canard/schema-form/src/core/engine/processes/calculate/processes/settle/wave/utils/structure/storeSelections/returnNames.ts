import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { listFields } from '../../../../utils/install/listFields';
import { touchChildren } from '../../../../utils/queue/touchChildren';
import { keepsOriginal } from '../../entry/keepsOriginal';
import { isEligible } from '../relive/isEligible';
import { readReach } from '../relive/readReach';
import { setDecision } from '../setDecision';
import type { SelectionChange } from './storeSelection';

/**
 * Let an address show its names again where a rule proposed a list in this wave and a name that appears has an original to return to. The
 * proposal cut one of the two containers of the address, whichever showed as the wave started.
 * What returns goes before what a rule proposed, so the value of the address becomes an object. A default does not: the list leaves
 * it no place.
 * @param state - The state with every selection of the step stored, because the selections of the names are asked; journals the decision.
 * @param changes - The selections that the step changes; an address that turns gets its new facts.
 */
export function returnNames(state: State, changes: SelectionChange[]): void {
  const { cutContainers } = state.work;
  for (let index = 0; index < changes.length; index++) {
    const [id, before, after] = changes[index];
    if (!after.byValue || after.field !== after.byValue.rows.field) continue;
    const map = state.instanceMap[id];
    const { names } = after.byValue;
    const object = map[names.field];
    const isCut =
      cutContainers.holds(state, map[after.field]) || cutContainers.holds(state, object);
    if (!isCut || readReach(state, object) < 0) continue;
    if (!listFields(state, object).some((field) => returns(state, field)))
      continue;
    changes[index] = [id, before, names];
    setDecision(state, id, names);
    touchChildren(state, object);
  }
}

/** Tell whether a field appears with the step and has an original. */
function returns(state: State, first: number): boolean {
  const local = readSelection(state, first)?.field ?? state.local[first];
  if (local < 0) return false;
  const map = state.instanceMap[first];
  return (
    !state.live[map[local]] &&
    isEligible(state, state.template[first], local, map) &&
    keepsOriginal(state, map[local])
  );
}
