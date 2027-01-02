import type { State } from '../../../../../structures/state/types/state';
import { THREW } from '../../../constants/threw';

/**
 * Keep a rule for the next operation while it throws, and let it go once it returns.
 * @param state - The state; `pendingRules` gains or loses the rule.
 * @param id - The occurrence of the rule.
 * @param result - What the rule returned, or THREW.
 * @returns The result.
 */
export function keepPending<Result>(
  state: State,
  id: number,
  result: Result,
): Result {
  if (result === THREW) state.pendingRules.add(id);
  else state.pendingRules.delete(id);
  return result;
}
