import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Store what a condition decided or a selection chose, and keep what it had before for the open layout step, which
 * divides a value whose place goes away by the declarations that received it.
 * @param state - The state; journals the decision and adds the one before to `former`.
 * @param id - A condition or a selection.
 * @param decision - The new decision or facts.
 */
export function storeDecision(
  state: State,
  id: number,
  decision: unknown,
): void {
  const { former } = state.work;
  if (!former.has(id)) former.set(id, state.solved[id]);
  journalWrite(state, 'solved', id);
  state.solved[id] = decision;
}
