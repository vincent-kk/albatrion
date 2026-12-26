import type { State } from '../../../../../structures/state/types/state';
import { readOriginal } from '../../../../../structures/state/utils/readings/readOriginal';
import { commit } from '../../../commit';
import { createContainers } from '../../../utils/install/createContainers';
import { refuseExcessDepth } from '../../../utils/install/refuseExcessDepth';
import { installInitial } from '../../../utils/instances/installInitial';
import { revealScope } from '../../../wave';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { installContext } from './installContext';

/**
 * Reset a subtree: load the target's original data into its scope as one operation that is settled and committed. Every
 * field of the scope starts over, and the conditions first read the loaded data as it stands. A whole-form load
 * installs its sources even while the root is inactive.
 * @param state - The mounted state; its journal and change lists are reset for the operation.
 * @param id - The occurrence whose subtree is reset; the root (0) resets the whole form.
 * @param context - The context supplied by a whole-form load, if present.
 * @throws BudgetError when the data reaches past the depth limit or the form does not settle.
 */
export function resetSubtree(
  state: State,
  id: number,
  context?: Readonly<Record<string, unknown>>,
) {
  if (!state.live[id] && id !== 0) return;
  beginOperation(state);
  if (context) installContext(state, context);
  const original = readOriginal(state, id);
  refuseExcessDepth(
    state,
    state.template[id],
    state.local[id],
    state.depth[id],
    original,
  );
  createContainers(state, id);
  for (const layout of listLayouts(state, id))
    installInitial(state, layout, original, 'take');
  revealScope(state, id, id === 0 ? undefined : id);
  settle(state);
  commit(state);
}
/** The occurrences of an address, one for each type it can take: all of them start over from the same data. */
function listLayouts(state: State, id: number): readonly number[] {
  const map = state.instanceMap[id];
  return state.selectionAt[id]?.twins.map((twin) => map[twin]) ?? [id];
}
