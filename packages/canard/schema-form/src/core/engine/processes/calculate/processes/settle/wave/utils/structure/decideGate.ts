import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { renewDecision } from '../decision/renewDecision';
import { setDecision } from './setDecision';

/**
 * Decide a condition that shows fields: their own `active`, or every `active` applied to them. A condition that throws
 * hides them and is decided again in the next operation.
 * @param state - The state; journals the decision and lets the layout step revisit the fields.
 * @param id - A gate occurrence.
 */
export function decideGate(state: State, id: number): void {
  const map = state.instanceMap[id];
  const supplier = map.forwarded?.get(state.local[id]);
  let decision: unknown;
  if (supplier === undefined) {
    const result = renewDecision(state, id, state.snapshot);
    if (result === undefined) return;
    decision = result !== THREW && result === true;
  } else {
    decision = state.solved[supplier];
  }
  if (decision === state.solved[id]) return;
  setDecision(state, id, decision);
  state.work.restless.push(id);
  for (const field of state.template[id].gated[state.local[id]])
    state.work.layoutQueue.add(map[field]);
  enqueueReaders(state, id);
}
