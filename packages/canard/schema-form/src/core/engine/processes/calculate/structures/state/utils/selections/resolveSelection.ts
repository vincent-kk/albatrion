
import type { SelectedFacts, SelectionPlan } from '../../../graph/types/selection';
import type { State } from '../../types/state';
import { chooseByValue } from './chooseByValue';
import { isSelectedFacts } from './isSelectedFacts';
import { readShownSource } from './readShownSource';
import { readWrittenSource } from './readWrittenSource';
import { selectFacts } from './resolveSelection/selectFacts';

/** The kinds of values that a selection is laid out for. */
const LAYOUTS = ['rows', 'names', 'rest'] as const;

/**
 * Resolve the facts the current decisions select, laid out for the value where it decides that. What the field has now stays the same
 * object while the same contributions apply in the same orders to the same kind of value, however long ago it was selected.
 * @param state - The active Solve.
 * @param id - The mounted selector.
 * @param plan - The address's ordered gates and the facts that were used lately.
 * @returns The fact record for the decisions currently attached to the selector.
 */
export function resolveSelection(
  state: State,
  id: number,
  plan: SelectionPlan,
): SelectedFacts {
  const selected = selectFacts(state, id, plan);
  const facts = selected.byValue
    ? chooseByValue(selected, readSource(state, id, plan, selected))
    : selected;
  const installed = state.solved[id];
  return isSelectedFacts(installed) &&
    installed.key === facts.key &&
    installed.field === facts.field &&
    isSameLayout(installed, facts)
    ? installed
    : facts;
}

/**
 * Read the value that an address is laid out for: what it shows. In a conflict nothing shows, and what the address keeps goes on in its
 * node, so that the input in it stays.
 */
function readSource(
  state: State,
  id: number,
  plan: SelectionPlan,
  selected: SelectedFacts,
): unknown {
  const slot = state.slot[state.instanceMap[id][plan.twins[0]]];
  return selected.hasTypeConflict
    ? readWrittenSource(state, slot)
    : readShownSource(state.snapshot, slot);
}

/** Tell whether two selections by the same decisions are laid out for the same kind of value, for which one field can show several. */
const isSameLayout = (one: SelectedFacts, other: SelectedFacts): boolean =>
  !one.byValue ||
  LAYOUTS.some(
    (name) => one.byValue?.[name] === one && other.byValue?.[name] === other,
  );
