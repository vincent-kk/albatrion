import type { FormReading } from '../../types/formReading';

/**
 * Tell whether an address can show one of several types, so that what lies below it depends on the one that does.
 * @param state - The form.
 * @param id - An occurrence at the address.
 */
export function hasSeveralTypes(
  state: Pick<FormReading, 'selectionAt'>,
  id: number,
): boolean {
  const plan = state.selectionAt[id];
  return plan !== undefined && plan.twins.length > 1;
}
