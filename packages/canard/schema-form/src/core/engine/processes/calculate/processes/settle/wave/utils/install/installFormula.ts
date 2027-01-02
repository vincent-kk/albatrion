import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { endWaiting } from '../../../utils/install/endWaiting';
import { installAt } from '../../../utils/install/installAt';
import { findLostList } from '../structure/findLostList';
import { isBelowHeldWhole } from './isBelowHeldWhole';
import { finishAtList } from './position/finishAtList';
import { protectValue } from './protectValue';

/**
 * Give a formula's result to its own field, unless its row has no value or the field's value or a value read whole
 * around it is protected.
 * @param state - The state in the reaction phase; journals the source.
 * @param id - The field.
 * @param value - The result.
 * @throws BudgetError when the value reaches past the structure limit.
 */
export function installFormula(state: State, id: number, value: unknown): void {
  // Only a list with more rows than its value has can stop the result, so any other form is not climbed.
  const lost = state.work.overlongLists.size > 0 ? findLostList(state, id) : -1;
  if (lost >= 0) return finishAtList(state, lost);
  const isStored =
    state.containersAt[state.parent[id]] === state.containerRevision;
  if (!isStored && isBelowHeldWhole(state, id)) return;
  if (state.kind[id] !== LEAF)
    return installAt(state, id, protectValue(state, id, value), 'rule');
  const slot = state.slot[id];
  if (state.heldAt[slot] === state.operation) return;
  if (state.unplaced[slot]) endWaiting(state, id, value);
  createContainers(state, id);
  if (!Object.is(value, state.stored[slot])) setStored(state, slot, value);
  setLeaf(state, id, state.readAccepted[id](state, id, value));
}
