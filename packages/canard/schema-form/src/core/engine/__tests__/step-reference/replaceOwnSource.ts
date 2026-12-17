import type { Slot, Value } from './types';

/**
 * Install the slot's own payload, with an extent only for a split array.
 * @param slot - Source slot whose descendants remain independently stored.
 * @param value - Raw scalar, object envelope, array extras, or opaque payload.
 * @param extent - Installed length when the slot owns positional storage.
 */
export function replaceOwnSource(
  slot: Slot,
  value: Value,
  extent?: number,
): void {
  slot.raw = value;
  // decisions.md: “The length of an array is the array's”.
  slot.itemCount = Array.isArray(value) ? extent : undefined;
}
