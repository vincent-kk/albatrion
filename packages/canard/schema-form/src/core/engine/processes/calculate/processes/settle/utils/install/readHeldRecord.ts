import type { State } from '../../../../structures/state/types/state';

/**
 * Read the object or the list a field appeared with in this input, whose keys and rows without a field are protected.
 * @param state - The state in the reaction phase.
 * @param slot - The address slot of the field.
 * @returns The record, or undefined while nothing at the address is protected, also when it was before the field left.
 */
export function readHeldRecord(state: State, slot: number): object | undefined {
  return state.heldAt[slot] === state.operation
    ? state.work.heldRecords.get(slot)
    : undefined;
}
