import { isSameValueZero } from '@winglet/common-utils/lib';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../cells/setLeaf';
import { setStored } from '../../cells/setStored';

/**
 * Install a value into a live leaf's stored source; its reading follows the source.
 * @param state - The state; journals and writes the stored source and the reading.
 * @param id - A live leaf occurrence.
 * @param value - The source; undefined clears it.
 */
export function installLeaf(state: State, id: number, value: unknown): void {
  const at = state.slot[id];
  if (!isSameValueZero(state.stored[at], value))
    setStored(state, at, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
  setLeaf(state, id, state.readAccepted[id](state, id, state.stored[at]));
}
