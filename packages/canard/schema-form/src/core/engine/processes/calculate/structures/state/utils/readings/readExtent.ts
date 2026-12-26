import type { FormReading } from '../../types/formReading';

/**
 * Count the positions of an array (`State.members`), with and without a field.
 * @param state - The state.
 * @param array - An array occurrence id.
 * @returns The length.
 */
export function readExtent(state: FormReading, array: number): number {
  return state.members[array];
}
