import type { State } from '../../../../structures/state/types/state';
import { markRuleTouched } from './markRuleTouched';

/**
 * Reach container reactions through descendants whose projected values changed (MODEL 266).
 * @param state - The working solution.
 * @param id - A changed field in that solution.
 */
export function markAncestorRules(state: State, id: number): void {
  for (let at = id; at >= 0; at = state.parent[at])
    if (state.template[at].injectionRules?.has(state.local[at])) markRuleTouched(state, at);
}
