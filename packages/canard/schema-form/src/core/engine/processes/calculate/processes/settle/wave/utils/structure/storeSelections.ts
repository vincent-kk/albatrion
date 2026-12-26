import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { markChanged } from '../../../utils/cells/markChanged';
import { touchTwinReaders } from '../../../utils/install/touchTwinReaders';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { noteShownValues } from './noteShownValues';
import { turnsNull } from './selection/turnsNull';
import { storeDecision } from './storeDecision';

/** A layout step whose conditions and selections are stored and whose fields still show as before. */
export interface DecidedLayout {
  /** What the form the conditions read showed at the queued addresses. */
  readonly shown: ReadonlyMap<number, unknown>;
  /** The selections that change, with their facts before and after. */
  readonly changes: readonly (readonly [
    id: number,
    before: SelectedFacts,
    after: SelectedFacts,
  ])[];
}

/**
 * Store the selections of a layout step, the first half of it: from here on every decision is the new one, and no field
 * has changed yet. What was written to a place the step takes away has to be divided now (`divideLeaving`), because
 * afterwards nothing tells who received it.
 * @param state - The state after `evaluateStructure`; journals the selections and empties `selected`.
 * @param form - The form the conditions were decided on.
 * @returns What `applyLayout` needs of the form before.
 */
export function storeSelections(
  state: State,
  form: FormReading,
): DecidedLayout {
  const { selected } = state.work;
  // A selection tells which field reads an address, so what shows is read before one changes.
  const shown = noteShownValues(state, form);
  const changes: [number, SelectedFacts, SelectedFacts][] = [];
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
  return { shown, changes };
}
