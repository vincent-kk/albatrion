import type { State } from '../../../../../structures/state/types/state';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { setDecision } from './setDecision';

/**
 * Keep a decision and wake its readers, when it differs from the last one. A row passes on what its place decided this way,
 * and only the condition itself counts as changed (`SettlementWork.restlessRules`).
 * @param state - The state; journals the decision.
 * @param id - The condition, or an answer of the place.
 * @param decision - What it is now; undefined while nothing decides it.
 */
export function publishDecision(
  state: State,
  id: number,
  decision: unknown,
): void {
  if (state.solved[id] === decision) return;
  setDecision(state, id, decision);
  enqueueReaders(state, id);
}
