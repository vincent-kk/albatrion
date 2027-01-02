import type { FormReading } from '../../types/formReading';
import type { ReadDecision } from '../../types/readDecision';
import { isOwnDeclaration } from '../../../contract/utils/declarations/isOwnDeclaration';
import { appliesFromAbove } from './appliesFromAbove';

/**
 * Tell whether a declared name belongs to its field even while a condition hides the field: some declaration that
 * applies offers it. A name that only declarations without effect offer is an undeclared key of the object, also where the object gives
 * settings to the name.
 * @param state - The state; reads the conditions as they are decided, also before the layout follows them.
 * @param child - The first occurrence at the name.
 * @param read - Reads the conditions when they are not the ones in effect.
 * @returns Whether the name belongs to the field.
 */
export function isReservedName(
  state: FormReading,
  child: number,
  read?: ReadDecision,
): boolean {
  if (state.template[child].isUndeclared) return false;
  const plan = state.selectionAt[child];
  if (!plan || plan.initial.selections.some(isOwnDeclaration)) return true;
  return plan.contributions.some(
    (contribution) =>
      isOwnDeclaration(contribution.input) &&
      appliesFromAbove(state, state.instanceMap[child], contribution, read),
  );
}
