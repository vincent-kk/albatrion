import type { State } from '../../types/state';

/**
 * Read what an input wrote at an address, or else what the address kept: the value the address is first laid out for.
 * @param state - The state with the input installed; read only.
 * @param slot - The slot of the address.
 * @returns The source, whether a field shows it or not.
 */
export function readWrittenSource(state: State, slot: number): unknown {
  const parked = state.work.parkedValues.get(slot);
  return parked ? parked.value : state.stored[slot];
}
