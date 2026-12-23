import {
  PHASE_INPUT,
  PHASE_REACTION,
} from '../../../../../structures/state/constants/writePhase';
import type { State } from '../../../../../structures/state/types/state';
import { STRUCTURE_LIMIT } from '../../../constants/structureLimit';
import { failSettlement } from '../../errors/failSettlement';
import { createItem } from '../../instances/createItem';
import { enterRow } from '../../instances/enterRow';
import { parkValue } from '../parkValue';

/**
 * Create the items of an array's places past its item list. The value of a row that a rule adds is only a proposal: the
 * defaults of the row come first.
 * @param state - The state; creates items. Rows the input adds with a value start with `enterRow`; those of a rule, or of an
 *   array that appears, join `layoutQueue`.
 * @param array - The array occurrence.
 * @param list - The array's item list; extended to `places`.
 * @param next - The written items.
 * @param places - The number of places the array holds after the write.
 * @throws BudgetError when the new items alone exceed the structure limit.
 */
export function appendItems(
  state: State,
  array: number,
  list: number[],
  next: readonly unknown[],
  places: number,
): void {
  if (state.liveCount + places - list.length > STRUCTURE_LIMIT)
    failSettlement(state, 'structureLimit');
  const isProposal = state.writePhase === PHASE_REACTION;
  for (let index = list.length; index < places; index++) {
    const value = isProposal ? undefined : next[index];
    const item = createItem(state, array, value, undefined, index);
    if (isProposal && index in next) parkValue(state, item, next[index]);
    list.push(item);
    if (state.writePhase === PHASE_INPUT && value !== undefined)
      enterRow(state, item);
    else state.layoutQueue.add(item);
  }
}
