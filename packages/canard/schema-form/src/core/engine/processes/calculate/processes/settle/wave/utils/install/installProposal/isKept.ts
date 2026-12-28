import type { State } from '../../../../../../structures/state/types/state';
import { hasValuelessParent } from '../../../../../../structures/state/utils/readings/hasValuelessParent';
import { isMisfit } from '../../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../../structures/state/utils/readings/isOwnValue';

/**
 * Tell whether a live field has a value already, so that writing it changes nothing. A write that clears an empty field
 * of an object without a value still gives that object one.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - The value to write.
 * @returns Whether nothing would change.
 */
export function isKept(state: State, id: number, value: unknown): boolean {
  return (
    isOwnValue(state, id, value) &&
    !isMisfit(state, id) &&
    !(value === undefined && hasValuelessParent(state, id))
  );
}
