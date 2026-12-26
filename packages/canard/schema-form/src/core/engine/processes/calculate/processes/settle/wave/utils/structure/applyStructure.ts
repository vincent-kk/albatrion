import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { markChanged } from '../../../utils/cells/markChanged';
import { touchTwinReaders } from '../../../utils/install/touchTwinReaders';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { divideLeaving } from '../entry/divideLeaving';
import { noteShownValues } from './noteShownValues';
import { relive } from './relive';
import { applySelection } from './selection/applySelection';
import { turnsNull } from './selection/turnsNull';
import { settleFlips } from './settleFlips';
import { storeDecision } from './storeDecision';

/** A selection that changes in one layout step, with its facts before and after. */
type SelectionChange = readonly [
  id: number,
  before: SelectedFacts,
  after: SelectedFacts,
];

/**
 * Let the decided conditions and selections take effect at once: every reached field follows its parent and its
 * conditions, an outer one first. A child of a container appears only where the conditions could read the container, so
 * the others wait for the next step.
 * @param state - The state after `evaluateStructure`; journals liveness and lists the fields that appear.
 * @param form - The form the conditions were decided on, when it is not the state.
 * @throws BudgetError when more fields are live, or lie deeper, than a form may have.
 */
export function applyStructure(state: State, form: FormReading = state): void {
  const { layoutQueue, selected } = state.work;
  if (layoutQueue.size === 0 && selected.size === 0) return;
  const shown = noteShownValues(state, form);
  const changes: SelectionChange[] = [];
  for (const [id, after] of selected) {
    const plan = state.template[id].selections!.get(state.local[id])!;
    const map = state.instanceMap[id];
    const before = readSelection(state, map[plan.twins[0]]) ?? plan.initial;
    changes.push([id, before, after]);
    const field = map[after.field];
    if (state.stored[state.slot[field]] === null && turnsNull(before, after))
      state.work.turnedNulls.add(field);
    if (
      state.live[field] &&
      excludesContainer(state, field, after) !==
        excludesContainer(state, field, before)
    ) {
      markChanged(state, field);
      touchChildren(state, field);
      touchTwinReaders(
        state,
        field,
        undefined,
        state.stored[state.slot[field]],
      );
    }
    storeDecision(state, id, after);
  }
  selected.clear();
  divideLeaving(state);
  state.work.former.clear();
  const levels: number[][] = [];
  for (const id of layoutQueue) (levels[state.depth[id]] ??= []).push(id);
  layoutQueue.clear();
  const flips: number[] = [];
  for (const level of levels)
    for (const id of level ?? [])
      if (!waitsForList(state, id)) relive(state, id, flips, shown.get(id));
  settleFlips(state, flips);
  state.work.turnedNulls.clear();
  for (const [id, before, after] of changes)
    applySelection(state, id, before, after);
}
/**
 * Tell whether a field is a row of a list that has yet to take a value the input wrote to the list or to an object around
 * it. Such a row still holds what it held before, and `relive` queues it again once the list shows.
 */
function waitsForList(state: State, id: number): boolean {
  const { parked } = state.work;
  const list = state.parent[id];
  if (parked.size === 0 || state.kind[list] !== ARRAY) return false;
  for (let at = list; at >= 0; at = state.parent[at])
    if (parked.get(state.slot[at])?.isPartial === false) return true;
  return false;
}
