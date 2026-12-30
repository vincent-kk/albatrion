import { SELECTION } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { resolveSelection } from '../../../../../structures/state/utils/selections/resolveSelection';
import { askParkedLayouts } from '../../../utils/install/askParkedLayouts';
import { decideBoundGate } from './decideBoundGate';
import { decideGate } from './decideGate';
import { decideStanding } from './decideStanding';
import { publishDecision } from './publishDecision';

/**
 * Decide every reached condition and selection from the values as the fields read them now, except those of a row that
 * has ended. Nothing takes effect here: a condition may read a field that the same decision hides, so the layout waits
 * until all of them are decided.
 * @param state - The state after a publication; empties `heap`, fills `layoutQueue` and `selected`.
 * @param isInput - Whether the step is the first one of the caller's input, whose values go before what an address kept.
 * @returns Whether the layout step has something to do.
 */
export function evaluateStructure(state: State, isInput: boolean): boolean {
  const { heap } = state.work;
  if (state.work.parked.size > 0) askParkedLayouts(state);
  if (heap.size > 0)
    heap.takeEach(state, (current, id) => decide(current, id, isInput));
  // A condition reached from now on belongs to the next layout step.
  state.revision++;
  return state.work.layoutQueue.size > 0 || state.work.selected.size > 0;
}
/** Decide one condition or selection. */
function decide(state: State, id: number, isInput: boolean): void {
  if (state.kind[id] === SELECTION) return proposeSelection(state, id, isInput);
  const local = state.local[id];
  const supplier = state.instanceMap[id].forwarded?.get(local);
  if (supplier !== undefined)
    return publishDecision(state, id, state.solved[supplier]);
  const gate = state.template[id].boundGates?.get(local);
  if (gate) decideBoundGate(state, id, gate);
  else if (state.template[id].standingCells?.has(local))
    decideStanding(state, id);
  else decideGate(state, id);
}
/** Hold the facts an address will have once every condition is decided. */
function proposeSelection(state: State, id: number, isInput: boolean): void {
  const plan = state.template[id].selections!.get(state.local[id])!;
  const field = state.instanceMap[id][plan.twins[0]];
  const facts = resolveSelection(state, id, plan, isInput);
  if (facts === (readSelection(state, field) ?? plan.initial)) return;
  state.work.selected.set(id, facts);
  state.work.layoutQueue.add(field);
}
