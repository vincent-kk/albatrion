import type { FormReading } from '../../types/formReading';
import { appliesFromAbove } from './isReservedName/appliesFromAbove';

/**
 * Tell whether a declared name belongs to its field even while a condition hides the field: some declaration that
 * applies offers it. A name that only declarations without effect offer is an undeclared key of the object. Below a
 * hidden object, a condition placed there decides nothing.
 * @param state - The state; reads the conditions as they are decided, also before the layout follows them.
 * @param child - The first occurrence at the name.
 * @param isReadHidden - Tells a hidden host whose conditions count by their decision all the same.
 * @returns Whether the name belongs to the field.
 */
export function isReservedName(
  state: FormReading,
  child: number,
  isReadHidden?: (host: number) => boolean,
): boolean {
  if (state.template[child].isUndeclared) return false;
  const plan = state.selectionAt[child];
  if (!plan || plan.initial.selections.length > 0) return true;
  return plan.contributions.some((contribution) =>
    appliesFromAbove(state, child, contribution, isReadHidden),
  );
}
