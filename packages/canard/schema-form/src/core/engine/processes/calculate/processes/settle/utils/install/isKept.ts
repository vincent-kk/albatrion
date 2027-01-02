import type { State } from '../../../../structures/state/types/state';
import { isMisfit } from '../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../structures/state/utils/readings/isOwnValue';

/**
 * Tell whether a live field has a value already, so that writing it changes nothing. A source that no type can read would
 * end with the write, so then it changes something. New rows and a container that does not go on are the caller's matter.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - The value to write.
 * @returns Whether nothing would change.
 */
export function isKept(state: State, id: number, value: unknown): boolean {
  return isOwnValue(state, id, value) && !isMisfit(state, id);
}
