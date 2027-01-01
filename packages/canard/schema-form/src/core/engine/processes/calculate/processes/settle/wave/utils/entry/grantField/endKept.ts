import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { clearHiddenChildren } from '../../../../utils/install/clearHiddenChildren';
import { endWaiting } from '../../../../utils/install/endWaiting';

/**
 * End what an address kept where a field appears that cannot read it and another value takes the place, as an input that writes the value
 * there does. An object that takes the place of an object goes on.
 * @param state - The state in the layout step, before the new value is stored; journals the cleared sources.
 * @param id - An occurrence at the address.
 * @param kept - What the address kept.
 * @param value - What takes the place; undefined for nothing, also where the container around does not go on.
 */
export function endKept(
  state: State,
  id: number,
  kept: unknown,
  value: unknown,
): void {
  if (isPlainObject(kept) && !isPlainObject(value)) endObject(state, id);
  endWaiting(state, id, value);
}
/** End an object in every layout of its address, since the field that takes the place can be of any type. */
function endObject(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const twin of state.selectionAt[id]?.twins ?? [state.local[id]])
    if (state.kind[map[twin]] === OBJECT) clearHiddenChildren(state, map[twin]);
}
