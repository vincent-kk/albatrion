import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { keepFacts } from '../decision/keepFacts';
import { keepPending } from '../decision/keepPending';
import { renewDecision } from '../decision/renewDecision';
import { setDecision } from './setDecision';

/**
 * Decide a condition that shows fields: their own `active`, or every `active` applied to them. It does not run while a
 * condition around it does not hold, which hides them too. One that throws hides them and is decided again in the next
 * operation.
 * @param state - The state; journals the decision and lets the layout step revisit the fields.
 * @param id - A gate occurrence.
 */
export function decideGate(state: State, id: number): void {
  const graph = state.template[id];
  const local = state.local[id];
  const map = state.instanceMap[id];
  const isOpen = graph.gatePrerequisites
    ?.get(local)
    ?.every((around) => state.solved[map[around]] === true);
  const result =
    isOpen === false
      ? rest(state, id)
      : renewDecision(state, id, state.snapshot);
  if (result === undefined) return;
  const decision = result !== THREW && result === true;
  if (decision === state.solved[id]) return;
  setDecision(state, id, decision);
  state.work.restlessRules.push(id);
  for (const field of graph.gated[local])
    state.work.layoutQueue.add(map[field]);
  enqueueReaders(state, id);
}
/** Let a condition forget what it read and what it threw, so that it runs again once those around it hold. */
function rest(state: State, id: number): false {
  keepFacts(state, id, undefined);
  return keepPending(state, id, false);
}
