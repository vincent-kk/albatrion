import type { State } from '../../../../../structures/state/types/state';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { setDecision } from './setDecision';

/**
 * Keep a decision and wake its readers, when it differs from the last one.
 * @param state - The state; journals the decision.
 * @param id - The condition.
 * @param decision - What it is now; undefined while nothing decides it.
 */
export function publishDecision(
  state: State,
  id: number,
  decision: unknown,
): void {
  if (state.solved[id] === decision) return;
  setDecision(state, id, decision);
  state.work.restless.push(id);
  enqueueReaders(state, id);
}
