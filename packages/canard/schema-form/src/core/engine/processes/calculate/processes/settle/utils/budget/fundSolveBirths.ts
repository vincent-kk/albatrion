import type { State } from '../../../../structures/state/types/state';
import type { ReactionAncestry } from '../../../../structures/state/types/reactionLineage';
import { joinReactionAncestry } from './joinReactionAncestry';

/**
 * Give Solve-created descendants their enclosing lineage joined with effective write ancestry (MODEL 289).
 * @param state - The working state with the ordered births from the current step.
 * @param funding - The ancestry joined from the step's effective writes.
 */
export function fundSolveBirths(state: State, funding: ReactionAncestry | undefined): void {
  const injectionState = state.injections!;
  for (const id of injectionState.births) {
    if (injectionState.ancestry.has(id)) continue;
    const ancestry = joinReactionAncestry(injectionState.ancestry.get(state.parent[id]), funding);
    if (ancestry) injectionState.ancestry.set(id, ancestry);
  }
  injectionState.births.clear();
}
