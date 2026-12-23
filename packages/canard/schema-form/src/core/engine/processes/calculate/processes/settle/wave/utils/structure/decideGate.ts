import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { evaluateDecision } from '../decision/evaluateDecision';

/**
 * Decide a condition that shows fields: their own `active`, or every `active` applied to them. A condition that throws
 * hides them and is decided again in the next operation.
 * @param state - The state; journals the decision and lets the layout step revisit the fields.
 * @param id - A gate occurrence.
 */
export function decideGate(state: State, id: number): void {
  const result = evaluateDecision(state, id);
  if (result === undefined) return;
  const decision = result !== THREW && result === true;
  if (decision === state.solved[id]) return;
  journalWrite(state, state.solved, id, state.solved[id]);
  state.solved[id] = decision;
  state.work.restless.add(id);
  const map = state.instanceMap[id];
  for (const field of state.template[id].gated[state.local[id]])
    state.work.layoutQueue.add(map[field]);
  enqueueReaders(state, id);
}
