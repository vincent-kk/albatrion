import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { chooseByValue } from '../../../../../../structures/state/utils/selections/chooseByValue';
import { readWrittenSource } from '../../../../../../structures/state/utils/selections/readWrittenSource';
import { collectOffered } from './collectOffered';

/**
 * Tell whether a field shows although the conditions of its row are undecided: a declaration that applies already offers
 * this occurrence at its address, and none of those that apply states an `active`.
 * @param state - The state; read only.
 * @param id - A field of the row.
 * @param decide - Reads the conditions.
 * @returns Whether the field shows.
 */
export function isUnconditional(
  state: State,
  id: number,
  decide: ReadDecision,
): boolean {
  const plan = state.selectionAt[id];
  if (!plan) return state.template[id].ownGate[state.local[id]] < 0;
  const { applied, isStated } = collectOffered(state, id, plan, decide);
  if (isStated) return false;
  const facts = chooseByValue(
    plan.resolve(applied),
    readWrittenSource(state, state.slot[id]),
  );
  return facts.field === state.local[id];
}
