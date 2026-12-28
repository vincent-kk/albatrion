import type { State } from '../../../../../structures/state/types/state';
import { evaluateStructure } from './evaluateStructure';
import { relive } from './relive';
import { applySelection } from './selection/applySelection';
import { settleFlips } from './settleFlips';
import { storeSelections } from './storeSelections';
import type { SelectionChange } from './storeSelections/storeSelection';

/**
 * Let the stored conditions and selections take effect at once, the second half of a layout step: every reached field
 * follows its parent and its conditions, an outer one first. A child of a container appears only where the conditions
 * could read the container, so the others wait for the next step.
 * @param state - The state after `storeSelections`; journals liveness, lists the fields that appear and forgets the
 *   decisions before the step.
 * @param changes - What `storeSelections` returned.
 * @throws BudgetError when more fields are live, or lie deeper, than a form may have.
 */
export function applyLayout(
  state: State,
  changes: readonly SelectionChange[],
): void {
  const { ended, layoutQueue } = state.work;
  const all = [...changes];
  const flips: number[] = [];
  for (;;) {
    layoutQueue.takeByDepth(state, relive, flips);
    if (layoutQueue.size === 0 && state.work.heap.size === 0) break;
    // An opening region can queue decisions without adding a row. They read this same snapshot.
    evaluateStructure(state);
    all.push(...storeSelections(state));
  }
  settleFlips(state, flips);
  // A copy of the selections, whose rows this step may have ended.
  for (const [id, before, after] of all)
    if (!ended.has(id)) applySelection(state, id, before, after);
}
