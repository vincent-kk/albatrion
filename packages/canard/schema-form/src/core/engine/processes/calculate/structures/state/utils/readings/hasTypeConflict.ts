import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether the declarations in effect at an address have no type in common. The field stays, reads nothing whatever
 * its source is, and has no fields below it.
 * @param state - The form.
 * @param id - An occurrence at the address.
 * @returns Whether the types conflict.
 */
export function hasTypeConflict(state: FormReading, id: number): boolean {
  return readSelection(state, id)?.hasTypeConflict === true;
}
