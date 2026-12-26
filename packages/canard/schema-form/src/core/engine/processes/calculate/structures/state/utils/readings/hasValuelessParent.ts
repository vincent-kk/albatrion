import type { FormReading } from '../../types/formReading';
import { isOwnValue } from './isOwnValue';

/**
 * Tell whether a field lies in an object without a value. A write that names the field gives that object a value, also
 * when it clears a field that is empty already.
 * @param state - The state; read only.
 * @param id - A live field.
 * @returns Whether its parent holds no value.
 */
export function hasValuelessParent(state: FormReading, id: number): boolean {
  const parent = state.parent[id];
  return parent >= 0 && isOwnValue(state, parent, undefined);
}
