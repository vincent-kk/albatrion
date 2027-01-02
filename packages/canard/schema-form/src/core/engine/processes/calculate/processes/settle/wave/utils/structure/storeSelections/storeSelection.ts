import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import { markChanged } from '../../../../utils/cells/markChanged';
import { touchChildren } from '../../../../utils/queue/touchChildren';
import { setDecision } from '../setDecision';

/** A selection that changes, with its facts before and after. */
export type SelectionChange = readonly [
  id: number,
  before: SelectedFacts,
  after: SelectedFacts,
];

/**
 * Store one selection of a layout step.
 * @param state - The state after `evaluateStructure`; journals the selection.
 * @param id - The selection.
 * @param after - What it chooses now.
 * @param changes - Gains the selection with what it chose before.
 */
export function storeSelection(
  state: State,
  id: number,
  after: SelectedFacts,
  changes: SelectionChange[],
): void {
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
