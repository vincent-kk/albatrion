import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { resolveSelection } from '../../../../../structures/state/utils/selections/resolveSelection';
import { journalWrite } from '../../../utils/journal/journalWrite';
import type { Loan } from './lendLayouts/listLoans';
import { rereadField } from './lendLayouts/rereadField';

/**
 * Take back the layouts lent for the first reading, so the decided layout is compared with the one each row really had.
 * @param state - The state after the conditions were decided; journals what it takes back and proposes the selections
 *   that differ from the ones the rows had. `foreseen` gains the arrays only the loan showed.
 * @param loans - What `lendLayouts` lent.
 */
export function returnLayouts(state: State, loans: readonly Loan[]): void {
  for (const { column, id, own, lent } of loans) {
    if (lent === true && state.kind[id] === ARRAY) state.work.foreseen.add(id);
    journalWrite<unknown>(state, state[column], id, state[column][id]);
    (state[column] as unknown[])[id] = own;
  }
  for (const loan of loans) {
    rereadField(state, loan);
    if (loan.column === 'solved') proposeAgain(state, loan.id);
  }
}
/** Compare a selection decided during the loan with the facts its row really had. */
function proposeAgain(state: State, id: number): void {
  const plan = state.template[id].selections!.get(state.local[id])!;
  const field = state.instanceMap[id][plan.twins[0]];
  const facts = resolveSelection(state, id, plan);
  state.work.selected.delete(id);
  if (facts === (readSelection(state, field) ?? plan.initial)) return;
  state.work.selected.set(id, facts);
  state.work.layoutQueue.add(field);
}
