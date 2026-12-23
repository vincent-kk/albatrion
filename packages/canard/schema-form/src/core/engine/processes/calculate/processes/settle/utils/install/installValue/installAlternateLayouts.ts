import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { installInitial } from '../../instances/installInitial';
import { clearContents } from '../clearContents';
import { parkValue } from '../parkValue';

/**
 * Hand the portions of a value to the other object and array layouts of its address. The rows of an array layout keep
 * theirs. The fields of an object layout are hidden, so they keep their originals and take a portion only if the same
 * input shows them; a value that is no object clears them.
 * @param state - The state and operation journal; the source of the address itself stays for the live layout to replace.
 * @param id - The live occurrence receiving the value.
 * @param value - The supplied value.
 */
export function installAlternateLayouts(
  state: State,
  id: number,
  value: unknown,
): void {
  const map = state.instanceMap[id];
  const slot = state.slot[id];
  const source = state.stored[slot];
  for (const local of state.selectionAt[id]!.twins) {
    const twin = map[local];
    if (twin === id) continue;
    if (state.kind[twin] === ARRAY) installInitial(state, twin, value, 'keep');
    if (state.kind[twin] !== OBJECT) continue;
    if (!isPlainObject(value)) {
      clearContents(state, twin);
      continue;
    }
    const layout = state.template[twin];
    for (const child of layout.children[local])
      parkValue(state, map[child], getOwnProperty(value, layout.key[child]));
  }
  // Every layout shares the slot. The live one still has to see the source this write replaces.
  state.stored[slot] = source;
}
