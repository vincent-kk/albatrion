import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { installInitial } from '../../instances/installInitial';
import { installInitialItems } from '../../instances/installInitial/installInitialItems';
import { isProtected } from '../isProtected';
import { installArray } from './installArray';

/**
 * Give the array layouts of an address the rows of a value, while the address shows another type. They show once the
 * address shows the array.
 * @param state - The state and operation journal; the source of the address itself stays as it is.
 * @param id - The live occurrence receiving the value.
 * @param value - The supplied value. One that is no array ends the rows.
 * @param isRule - Whether a rule gives it. Its rows are divided by the declarations in effect as the wave started, and what the hidden
 *   rows kept ends only after the step (`settleCuts`), because a row that appears in it still takes that. At a protected address it stays.
 */
export function installRows(
  state: State,
  id: number,
  value: unknown,
  isRule = false,
): void {
  const map = state.instanceMap[id];
  const slot = state.slot[id];
  const source = state.stored[slot];
  for (const local of state.selectionAt[id]?.twins ?? []) {
    const list = map[local];
    if (list === id || state.kind[list] !== ARRAY) continue;
    if (isRule && isArray(value)) {
      installArray(state, list, value, 'rule');
      if (!isProtected(state, list)) state.work.cutContainers.set(list, value);
    } else {
      // The other places of the address stay as they are, which `installInitial` would start anew with a row.
      installInitialItems(state, list, value, 'keep', installInitial);
      if (isArray(value)) state.work.loadedContainers.add(list);
    }
  }
  // Every layout shares the slot, and the live one still has to see the source it replaces.
  state.stored[slot] = source;
}
