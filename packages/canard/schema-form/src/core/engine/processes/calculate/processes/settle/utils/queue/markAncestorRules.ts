import type { State } from '../../../../structures/state/types/state';

/**
 * Reach container reactions through descendants whose projected values changed.
 * @param state - The working solution.
 * @param id - A changed field in that solution.
 */
export function markAncestorRules(state: State, id: number): void {
  for (let at = id; at >= 0; at = state.parent[at])
    if (state.template[at].injectionRules?.has(state.local[at]))
      state.work.handlerQueue.add(at);
}
