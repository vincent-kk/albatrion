import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Store what a condition decided or a selection chose. The snapshot keeps what it was until the step ends.
 * @param state - The state; journals the decision.
 * @param id - A condition or a selection.
 * @param decision - The new decision or facts.
 */
export function setDecision(state: State, id: number, decision: unknown): void {
  journalWrite(state, 'solved', id);
  state.solved[id] = decision;
}
