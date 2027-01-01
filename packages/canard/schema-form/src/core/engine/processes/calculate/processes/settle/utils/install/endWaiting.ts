import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { clearUnplaced } from './clearUnplaced';

/**
 * End the originals that wait at an address without a field, where a value takes the place of what lay there. An object that takes the
 * place of an object goes on, whoever writes it, and so does what waits in it.
 * @param state - The state; journals `unplaced`.
 * @param id - An occurrence at the address.
 * @param value - The value that takes the place; undefined for none.
 */
export function endWaiting(state: State, id: number, value: unknown): void {
  const slot = state.slot[id];
  if (state.unplaced[slot]?.kind === 'object' && isPlainObject(value)) return;
  clearUnplaced(state, slot);
}
