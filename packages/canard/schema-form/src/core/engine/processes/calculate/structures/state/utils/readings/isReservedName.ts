import type { SelectionContribution } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import { matchesGate } from '../selections/matchesGate';
import { readSelection } from '../selections/readSelection';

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
/** Tell whether every condition of a contribution holds and is placed at a live field. */
function appliesFromAbove(
  state: FormReading,
  child: number,
  { guards }: SelectionContribution,
): boolean {
  const instance = state.instanceMap[child];
  return guards.every((guard) => {
    const gate = instance[guard.occurrence];
    const host = state.template[gate].boundGates?.get(state.local[gate])?.host;
    return (
      showsHiddenParent(state, child, gate) ||
      (matchesGate(state, instance, guard) &&
        (host === undefined || state.live[state.instanceMap[gate][host]]))
    );
  });
}
/** Tell whether a condition only shows one of the hidden objects around the name, which offers its names regardless. */
function showsHiddenParent(state: FormReading, child: number, gate: number): boolean {
  for (
    let up = state.parent[child];
    up >= 0 && !state.live[up];
    up = state.parent[up]
  ) {
    const instance = state.instanceMap[up];
    const isStated = state.selectionAt[up]?.contributions.some(
      ({ conditions }) =>
        conditions.some(
          (condition) => instance[condition.gate.occurrence] === gate,
        ),
    );
    if (isStated) return true;
  }
  return false;
}
