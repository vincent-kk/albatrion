import type { State } from '../../../../../structures/state/types/state';
import { returnNames } from './storeSelections/returnNames';
import {
  type SelectionChange,
  storeSelection,
} from './storeSelections/storeSelection';

/**
 * Store the selections of a layout step, the first half of it: from here on every decision is the new one, and no field
 * has changed yet. What was written to a place the step takes away has to be divided now (`divideLeaving`), because
 * afterwards nothing tells who received it.
 * @param state - The state after `evaluateStructure`; journals the selections and empties `selectedFacts`.
 * @returns What `applyLayout` needs of the form before.
 */
export function storeSelections(state: State): readonly SelectionChange[] {
  const { selectedFacts } = state.work;
  const changes: SelectionChange[] = [];
  if (selectedFacts.size > 0) selectedFacts.takeEach(state, storeSelection, changes);
  if (state.work.cutContainers.size > 0) returnNames(state, changes);
  return changes;
}
