import type { Form } from '../../types/form';
import type { ReactionAncestry } from '../../types/reactionLineage';
import { joinReactionAncestry } from './joinReactionAncestry';

/**
 * Give Solve-created descendants their enclosing lineage joined with effective write ancestry (MODEL 289).
 * @param form - The working form with the ordered births from the current step.
 * @param funding - The ancestry joined from the step's effective writes.
 */
export function fundSolveBirths(form: Form, funding: ReactionAncestry | undefined): void {
  const state = form.injections!;
  for (const id of state.births) {
    if (state.ancestry.has(id)) continue;
    const ancestry = joinReactionAncestry(state.ancestry.get(form.parent[id]), funding);
    if (ancestry) state.ancestry.set(id, ancestry);
  }
  state.births.clear();
}
