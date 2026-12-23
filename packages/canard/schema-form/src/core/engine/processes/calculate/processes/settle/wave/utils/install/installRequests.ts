import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { installAt } from '../../../utils/install/installAt';
import type { WaveRequests } from '../observe/observeRules';
import { installHandlerWrite } from './installHandlerWrite';
import { protectValue } from './protectValue';

/**
 * Install what the rules of a wave ask for: the formulas first, then the handlers' writes, where a later one wins.
 * @param state - The state in the reaction phase; journals the sources.
 * @param requests - The requests, all read from the form the wave started with.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function installRequests(
  state: State,
  { derived, injected }: WaveRequests,
): void {
  for (const [id, value] of derived) installFormula(state, id, value);
  for (const write of injected) installHandlerWrite(state, write);
}
/** Give a formula's result to its own field, unless the field's value is protected. */
function installFormula(state: State, id: number, value: unknown): void {
  if (state.kind[id] !== LEAF)
    return installAt(state, id, protectValue(state, id, value), 'rule');
  const slot = state.slot[id];
  if (state.heldAt[slot] === state.operation) return;
  createContainers(state, id);
  if (!Object.is(value, state.stored[slot])) setStored(state, slot, value);
  setLeaf(state, id, state.readAccepted[id](state, id, value));
}
