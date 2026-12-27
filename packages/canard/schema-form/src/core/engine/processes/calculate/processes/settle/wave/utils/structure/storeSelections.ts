import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { markChanged } from '../../../utils/cells/markChanged';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { setDecision } from './setDecision';

/** A selection that changes, with its facts before and after. */
export type SelectionChange = readonly [
  id: number,
  before: SelectedFacts,
  after: SelectedFacts,
];

/**
 * Store the selections of a layout step, the first half of it: from here on every decision is the new one, and no field
 * has changed yet. What was written to a place the step takes away has to be divided now (`divideLeaving`), because
 * afterwards nothing tells who received it.
 * @param state - The state after `evaluateStructure`; journals the selections and empties `selected`.
 * @returns What `applyLayout` needs of the form before.
 */
export function storeSelections(
  state: State,
): readonly SelectionChange[] {
  const { selected } = state.work;
  const changes: SelectionChange[] = [];
  for (const [id, after] of selected) {
    const plan = state.template[id].selections!.get(state.local[id])!;
    const map = state.instanceMap[id];
    const before = readSelection(state, map[plan.twins[0]]) ?? plan.initial;
    changes.push([id, before, after]);
    const field = map[after.field];
    if (
      state.live[field] &&
      excludesContainer(state, field, after) !==
        excludesContainer(state, field, before)
    ) {
      markChanged(state, field);
      touchChildren(state, field);
    }
    setDecision(state, id, after);
  }
  selected.clear();
  return changes;
}
