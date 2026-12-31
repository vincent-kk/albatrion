import type { State } from '../../../../../structures/state/types/state';
import { evaluateStructure } from './evaluateStructure';
import { type LayoutStep, relive } from './relive';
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
 * @param isInput - Whether the step is the first one of the caller's input.
 * @throws BudgetError when more fields are live, or lie deeper, than a form may have.
 */
export function applyLayout(
  state: State,
  changes: readonly SelectionChange[],
  isInput: boolean,
): void {
  const { endedOccurrences, layoutQueue } = state.work;
  const all = [...changes];
  const step: LayoutStep = { isInput, flips: [] };
  for (;;) {
    layoutQueue.takeByDepth(state, relive, step);
    if (layoutQueue.size === 0) break;
    // A list that shows can bring rows no condition has seen, and so can a recursive property that opens bring fields.
    // They are decided by the same snapshot, in the same step.
    evaluateStructure(state, isInput);
    // One by one: a step can store more selections than a call takes arguments.
    for (const change of storeSelections(state)) all.push(change);
  }
  settleFlips(state, step.flips);
  // A copy of the selections, whose rows this step may have ended.
  for (const [id, before, after] of all)
    if (!endedOccurrences.has(id)) applySelection(state, id, before, after);
}
