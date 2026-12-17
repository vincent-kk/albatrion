import { isSameValueZero } from '@winglet/common-utils/lib';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../cells/setLeaf';
import { setStored } from '../../cells/setStored';
import { fillEmptyItem } from '../../instances/fillEmptyItem';
import { enqueue } from '../../queue/enqueue';

/**
 * Installs a value into a leaf's stored source. A whole write to a derived leaf makes the written value its held source
 * and the leaf stale when live (MODEL line 202; the stale rule then decides the value, MODEL line 337); otherwise an
 * empty item leaf is filled and a live leaf's reading follows the source.
 * @param state - The mounted state; journals and writes the leaf's stored source, and queues or sets the leaf.
 * @param id - A leaf occurrence id.
 * @param value - The source for `id`'s address; undefined clears it.
 * @param holdsFormula - Whether a whole write holds this field's active formula source.
 */
export function installLeaf(
  state: State,
  id: number,
  value: unknown,
  holdsFormula: boolean,
) {
  const at = state.slot[id];
  if (holdsFormula) {
    if (!isSameValueZero(state.stored[at], value)) setStored(state, at, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
    if (state.live[id]) {
      state.forcedAt[id] = state.revision;
      enqueue(state, id);
    }
    return;
  }
  const filled = fillEmptyItem(state, id, value);
  if (!isSameValueZero(state.stored[at], filled)) setStored(state, at, removeUndefined(filled, COPY_REMOVE_UNDEFINED_OPTIONS));
  if (state.live[id]) setLeaf(state, id, state.readAccepted[id](state, id, state.stored[at]));
}
