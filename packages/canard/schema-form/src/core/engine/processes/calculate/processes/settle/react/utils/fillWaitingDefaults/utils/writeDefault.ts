import type { State } from '../../../../../../structures/state/types/state';
import { recordLoadInitial } from '../../../../utils/selections/recordLoadInitial';
import { installAt } from '../../../../utils/install/installAt';
import { readDefault } from '../../readDefault';
import { solveAgain } from '../../solveAgain';
import { installChargedDefault } from './installChargedDefault';

/**
 * Writes a marked field's selected default and solves again (MODEL 253): installs it in a new revision, protects the
 * filled slot during a load, and counts a group element for the instrument.
 * @param state - The mounted state; the default is installed (journaled) and `protectedSlots` may grow.
 * @param id - The field just marked.
 * @param propagate - The Solve step.
 * @throws BudgetError when the Solve exhausts a loop.
 */
export function writeDefault(
  state: State,
  id: number,
  propagate: (state: State) => void,
) {
  state.revision++;
  if (
    state.instrument &&
    state.template[id].groupDefault[state.local[id]] !== null &&
    readDefault(state, id) !== state.template[id].defaults[state.local[id]]
  )
    state.instrument.groupDefaults++;
  const value = readDefault(state, id);
  const declaration = state.template[id].defaultDeclarations?.get(state.local[id]);
  if (declaration && state.injections) installChargedDefault(state, id, value, declaration);
  else installAt(state, id, value, false);
  if (state.loadInitial) recordLoadInitial(state, state.slot[id], value);
  if (
    state.loading &&
    state.readAccepted[id](state, id, state.stored[state.slot[id]]) !== undefined
  )
    state.protectedSlots.add(state.slot[id]);
  solveAgain(state, propagate);
  if (state.injections) state.injections.solveAncestry = undefined;
}
