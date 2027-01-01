import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { resolveSelection } from '../../../../../../structures/state/utils/selections/resolveSelection';
import { decideBoundGate } from '../decideBoundGate';
import { decideGate } from '../decideGate';
import { decideStanding } from '../decideStanding';
import { publishDecision } from '../publishDecision';

/** Decide one condition or selection. */
export function decide(state: State, id: number, isInput: boolean): void {
  if (state.kind[id] === SELECTION) return proposeSelection(state, id, isInput);
  const local = state.local[id];
  const supplier = state.instanceMap[id].forwardedAnswers?.get(local);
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
  state.work.selectedFacts.set(id, facts);
  state.work.layoutQueue.add(field);
}
