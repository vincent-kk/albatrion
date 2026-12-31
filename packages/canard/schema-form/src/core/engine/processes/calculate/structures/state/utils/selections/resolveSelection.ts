
import type { SelectedFacts, SelectionPlan } from '../../../graph/types/selection';
import type { State } from '../../types/state';
import { chooseByValue } from './chooseByValue';
import { isSelectedFacts } from './isSelectedFacts';
import { selectFacts } from './resolveSelection/selectFacts';

/** The kinds of values that a selection is laid out for. */
const LAYOUTS = ['rows', 'names', 'rest'] as const;

/**
 * Resolve the facts the current decisions select, laid out for the value where it decides that. What the field has now stays the same
 * object while the same contributions apply in the same orders to the same kind of value, however long ago it was selected.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and the facts that were used lately.
 * @param isInput - Whether the step is the first one of the caller's input.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(
  state: State,
  id: number,
  plan: SelectionPlan,
  isInput: boolean,
): SelectedFacts {
  const facts = chooseByValue(
    state,
    state.slot[state.instanceMap[id][plan.twins[0]]],
    selectFacts(state, id, plan),
    isInput,
  );
  const installed = state.solved[id];
  return isSelectedFacts(installed) &&
    installed.key === facts.key &&
    installed.field === facts.field &&
    isSameLayout(installed, facts)
    ? installed
    : facts;
}

/** Tell whether two selections by the same decisions are laid out for the same kind of value, for which one field can show several. */
const isSameLayout = (one: SelectedFacts, other: SelectedFacts): boolean =>
  !one.byValue ||
  LAYOUTS.some(
    (name) => one.byValue?.[name] === one && other.byValue?.[name] === other,
  );
