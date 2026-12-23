import type { SelectionContribution } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import { matchesGate } from '../selections/matchesGate';
import { readSelection } from '../selections/readSelection';
import { isOwnCondition } from './isOwnCondition';

/**
 * Tell whether a declared name belongs to its field even while a condition hides the field: some declaration that
 * applies offers it. A name that only declarations without effect offer is an undeclared key of the object. Below a
 * hidden object, a condition placed there decides nothing.
 * @param state - The state after a layout step; reads the decided conditions.
 * @param child - The first occurrence at the name.
 * @returns Whether the name belongs to the field.
 */
export function isReservedName(state: FormReading, child: number): boolean {
  const plan = state.selectionAt[child];
  if (!plan || plan.initial.selections.length > 0) return true;
  if (state.live[state.parent[child]])
    return (readSelection(state, child)?.selections.length ?? 0) > 0;
  return plan.contributions.some((contribution) =>
    appliesFromAbove(state, child, contribution),
  );
}
/**
 * Tell whether every condition of a contribution lets it offer a name of a hidden object. A condition placed at a live
 * field has to hold. One placed at a hidden object is not decided: an `active` then hides the fields without giving their
 * names away, a branch the data chooses offers none until it is chosen.
 */
function appliesFromAbove(
  state: FormReading,
  child: number,
  { guards }: SelectionContribution,
): boolean {
  const instance = state.instanceMap[child];
  return guards.every((guard) => {
    const gate = instance[guard.occurrence];
    if (showsHiddenParent(state, child, gate)) return true;
    const bound = state.template[gate].boundGates?.get(state.local[gate]);
    const isDecided = !bound || state.live[state.instanceMap[gate][bound.host]];
    return isDecided
      ? matchesGate(state, instance, guard)
      : 'expression' in bound.input.condition;
  });
}
/** Tell whether a condition only shows one of the hidden objects around the name, which offers its names regardless. */
function showsHiddenParent(
  state: FormReading,
  child: number,
  gate: number,
): boolean {
  for (
    let up = state.parent[child];
    up >= 0 && !state.live[up];
    up = state.parent[up]
  )
    if (isOwnCondition(state, up, gate)) return true;
  return false;
}
