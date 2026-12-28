import {
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { installAt } from '../../../utils/install/installAt';
import type { WaveRequests } from '../observe/observeRules';
import { findLostList } from '../structure/findLostList';
import { installHandlerWrite } from './installHandlerWrite';
import { finishAtList } from './position/finishAtList';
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
  for (const [id, value] of derived)
    // An earlier request can end the row of a later one.
    if (!state.work.ended.has(id)) installFormula(state, id, value);
  for (const write of injected) installHandlerWrite(state, write);
}
/** Tell whether a field lies below a null the input is to keep, which a value there would replace. */
function isBelowHeldNull(state: State, id: number): boolean {
  let up = state.parent[id];
  while (up >= 0 && state.kind[up] === OBJECT && !hasNullContainerSource(state, up))
    up = state.parent[up];
  return (
    up >= 0 &&
    state.kind[up] === OBJECT &&
    state.heldAt[state.slot[up]] === state.operation
  );
}
/** Give a formula's result to its own field, unless its row has no value or the field's value or the null around it is protected. */
function installFormula(state: State, id: number, value: unknown): void {
  // Only a list with more rows than its value has can stop the result, so any other form is not climbed.
  const lost = state.work.overlong.size > 0 ? findLostList(state, id) : -1;
  if (lost >= 0) return finishAtList(state, lost);
  const isStored = state.containersAt[state.parent[id]] === state.containerRevision;
  if (!isStored && isBelowHeldNull(state, id)) return;
  if (state.kind[id] !== LEAF)
    return installAt(state, id, protectValue(state, id, value), 'rule');
  const slot = state.slot[id];
  if (state.heldAt[slot] === state.operation) return;
  createContainers(state, id);
  if (!Object.is(value, state.stored[slot])) setStored(state, slot, value);
  setLeaf(state, id, state.readAccepted[id](state, id, value));
}
