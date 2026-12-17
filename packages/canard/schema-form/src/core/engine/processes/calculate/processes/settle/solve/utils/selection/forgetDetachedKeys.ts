import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';

/**
 * Forget the keys of formulas still detached when the Solve completes (MODEL 208).
 * @param state - The settling form with its deferred detachments.
 */
export function forgetDetachedKeys(state: State): void {
  const detached = state.detachedRules!;
  for (const id of detached) if (!hasActiveFormula(state, id) && state.key[id] !== undefined) {
    journalWrite(state, state.key, id, state.key[id]);
    state.key[id] = undefined;
  }
  detached.clear();
}
