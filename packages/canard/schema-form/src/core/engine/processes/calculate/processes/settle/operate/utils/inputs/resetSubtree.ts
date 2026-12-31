import type { State } from '../../../../../structures/state/types/state';
import { readOriginal } from '../../../../../structures/state/utils/readings/readOriginal';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { commit } from '../../../commit';
import { createContainers } from '../../../utils/install/createContainers';
import { setGiven } from '../../../utils/install/setGiven';
import { installInitial } from '../../../utils/instances/installInitial';
import { revealScope, settleWaves } from '../../../wave';
import { beginOperation } from '../writes/beginOperation';
import { holdLoaded } from './holdLoaded';
import { installContext } from './installContext';

/**
 * Reset a subtree: load the target's original data into its scope as one operation that is settled and committed. Every
 * field of the scope starts over, and the conditions first read the loaded data as it stands. The first load runs
 * before the root shows.
 * @param state - The mounted state between two inputs; the record and the journal of the last one are empty (`closeInput`).
 * @param id - The occurrence whose subtree is reset; the root (0) resets the whole form.
 * @param context - The context supplied by a whole-form load, if present.
 * @throws BudgetError when the form does not settle or shows a field past the depth limit.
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
  if (state.parent[id] < 0) setGiven(state, original !== undefined);
  createContainers(state, id);
  for (const layout of listLayouts(state, id))
    installInitial(state, layout, original, 'take');
  revealScope(state, id);
  if (original !== undefined && findLiveTwin(state, id) < 0)
    holdLoaded(state, id, original);
  settleWaves(state);
  commit(state);
}
/** The occurrences of an address, one for each type it can take: all of them start over from the same data. */
function listLayouts(state: State, id: number): readonly number[] {
  const map = state.instanceMap[id];
  return state.selectionAt[id]?.twins.map((twin) => map[twin]) ?? [id];
}
