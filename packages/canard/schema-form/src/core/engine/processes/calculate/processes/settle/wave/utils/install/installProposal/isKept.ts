import type { State } from '../../../../../../structures/state/types/state';
import { isOwnValue } from '../../../../../../structures/state/utils/readings/isOwnValue';
import { keepsUnread } from '../../../../../../structures/state/utils/readings/keepsUnread';

/**
 * Tell whether a live field of a container that stands has a value already, so that writing it changes nothing. A source
 * below it that no type can read would end with the write, so then it changes something.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - The value to write.
 * @returns Whether nothing would change.
 */
export function isKept(state: State, id: number, value: unknown): boolean {
  return isOwnValue(state, id, value) && !keepsUnread(state, id);
}
