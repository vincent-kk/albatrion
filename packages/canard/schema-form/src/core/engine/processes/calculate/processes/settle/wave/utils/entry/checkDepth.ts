import type { State } from '../../../../../structures/state/types/state';
import { failSettlement } from '../../../utils/errors/failSettlement';
import { exceedsDepth } from '../../../utils/lifetimes/exceedsDepth';

/**
 * End the input when a field past the depth limit stays, because no value read whole stands above it after all. A field
 * can appear with a null it kept and then take the object the input wrote, so this is asked once the values are given.
 * @param state - The state once the fields of a step have their values.
 * @throws BudgetError when a field lies deeper than it may.
 */
export function checkDepth(state: State): void {
  state.work.deepFields.showEach(state, checkField, undefined);
}
/** Check one field that was live past the limit when it appeared. */
function checkField(state: State, id: number): void {
  if (state.live[id] && exceedsDepth(state, id))
    failSettlement(state, 'structureLimit');
}
