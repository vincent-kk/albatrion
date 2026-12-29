import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Store what a condition read for its decision, or nothing when the decision cannot be reused.
 * @param state - The state; journals the facts when they change.
 * @param id - The condition.
 * @param facts - What it read, or undefined where it did not run or threw.
 */
export function keepFacts(
  state: State,
  id: number,
  facts: unknown[] | undefined,
): void {
  if (state.key[id] === facts) return;
  journalWrite(state, 'key', id);
  state.key[id] = facts;
}
