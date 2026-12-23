import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { markChanged } from '../../../../utils/cells/markChanged';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { enqueue } from '../../../../utils/queue/enqueue';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { markRuleTouched } from '../../../../utils/queue/markRuleTouched';
import { hasActiveFormula } from '../../../../../../structures/state/utils/selections/hasActiveFormula';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Record reset appearances and protect accepted derived initial sources before the first Solve.
 * @param state - The installed form in load mode.
 * @param scope - The reset fields and their installed positions, in traversal order.
 */
export function primeResetScope(state: State, scope: readonly number[]): void {
  const op = state.operation;
  for (const occurrence of scope) {
    const innerOccurrence = state.template[occurrence];
    const localIndex = state.local[occurrence];
    // The load filter protects a supplied initial value at every derived field of the scope, also one that
    // becomes live only during the load.
    if (state.kind[occurrence] === LEAF && innerOccurrence.formula[localIndex]) {
      journalWrite(state, state.initialHeld, occurrence, state.initialHeld[occurrence]);
      state.initialHeld[occurrence] =
        state.readAccepted[occurrence](state, occurrence, state.stored[state.slot[occurrence]]) !== undefined;
    }
    if (!state.live[occurrence]) continue;
    // A recreated item already appeared in reliveItems.
    if (state.appearedAt[occurrence] !== op) {
      journalWrite(state, state.appearedAt, occurrence, state.appearedAt[occurrence]);
      state.appearedAt[occurrence] = op;
      if (innerOccurrence.defaultFields?.has(localIndex)) state.appeared.push(occurrence);
    }
    if (innerOccurrence.injectionRules?.has(localIndex)) {
      state.injections!.loadScope.add(occurrence);
      markRuleTouched(state, occurrence);
    }
    if (state.kind[occurrence] !== LEAF) {
      markChanged(state, occurrence);
      continue;
    }
    if (innerOccurrence.formula[localIndex] && (!innerOccurrence.selections?.has(localIndex) || hasActiveFormula(state, occurrence))) {
      state.forcedAt[occurrence] = state.revision;
      enqueue(state, occurrence);
    } else setLeaf(state, occurrence, state.readAccepted[occurrence](state, occurrence, state.stored[state.slot[occurrence]]));
  }
}
