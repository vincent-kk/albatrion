import type { State } from '../../../../../../structures/state/types/state';
import { markChanged } from '../../../../utils/cells/markChanged';

/**
 * Publish the refused calculated projections and keep their supplying equations reachable (MODEL 304, 345).
 * @param state - The working state retaining the last completed candidate sweep.
 */
export function queueRefusedLayouts(state: State): void {
  for (const [id, { authority }] of state.injections!.layoutProposals!) {
    state.pending.push(authority.field);
    markChanged(state, id);
  }
}
