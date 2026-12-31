import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import {
  RECURSION_GROWTH_START,
  STRUCTURE_LIMIT,
} from '../../../constants/structureLimit';
import { failSettlement } from '../../errors/failSettlement';
import { countGrowth } from '../../instances/countGrowth';
import { createItem } from '../../instances/createItem';
import { enterRow } from '../../instances/enterRow';
import { parkValue } from '../parkValue';

/**
 * Create the items of a written list past the ones the array has. The value of a row that a rule adds is only a proposal: the
 * defaults of the row come first.
 * @param state - The state; creates items. Rows the input adds with a value start with `enterRow`; those of a rule, or of an
 *   array that appears, join `layoutQueue`.
 * @param array - The array occurrence.
 * @param list - The array's item list; extended to the written length.
 * @param next - The written items.
 * @param writer - Who installs the array.
 * @throws BudgetError when the new items alone exceed the structure limit, or a recursion grows past its own (`countGrowth`).
 */
export function appendItems(
  state: State,
  array: number,
  list: number[],
  next: readonly unknown[],
  writer: Writer,
): void {
  if (state.liveCount + next.length - list.length > STRUCTURE_LIMIT)
    failSettlement(state, 'structureLimit');
  const isProposal = writer === 'rule';
  // A default comes again with every row, and what a rule gives is none of the input's either.
  const isGrown =
    state.stored.length > RECURSION_GROWTH_START &&
    (isProposal || state.markedAt[array] === state.operation);
  for (let index = list.length; index < next.length; index++) {
    const value = isProposal ? undefined : next[index];
    const item = createItem(state, array, value, undefined, index);
    if (isProposal && index in next)
      parkValue(state, item, next[index], writer);
    if (isGrown && state.template[item].isRecursive)
      countGrowth(state, item, state.template[item]);
    list.push(item);
    if (writer === 'input' && value !== undefined) enterRow(state, item);
    else state.work.layoutQueue.add(item);
  }
}
