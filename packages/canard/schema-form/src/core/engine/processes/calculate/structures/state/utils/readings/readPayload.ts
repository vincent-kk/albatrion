import type { FormReading } from '../../types/formReading';

/**
 * Read the source an address stands for: what an array has itself at a row, else what the field there keeps.
 * @param state - The form.
 * @param slot - The slot of the address.
 * @returns The source.
 */
export function readPayload(
  state: Pick<FormReading, 'ownRows' | 'stored'>,
  slot: number,
): unknown {
  const own = state.ownRows[slot];
  return own === undefined ? state.stored[slot] : own;
}
