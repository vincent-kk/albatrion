import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { installInitial } from '../../instances/installInitial';

/**
 * Give the array layouts of an address the rows of a value, while the address shows another type. They show once the
 * address shows the array.
 * @param state - The state and operation journal; the source of the address itself stays as it is.
 * @param id - The live occurrence receiving the value.
 * @param value - The supplied value. One that is no array ends the rows.
 */
export function installRows(state: State, id: number, value: unknown): void {
  const map = state.instanceMap[id];
  const slot = state.slot[id];
  const source = state.stored[slot];
  for (const local of state.selectionAt[id]?.twins ?? [])
    if (map[local] !== id && state.kind[map[local]] === ARRAY)
      installInitial(state, map[local], value, 'keep');
  // Every layout shares the slot, and the live one still has to see the source it replaces.
  state.stored[slot] = source;
}
