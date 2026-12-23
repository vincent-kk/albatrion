import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';
import { appliesFromAbove } from './isReservedName/appliesFromAbove';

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
