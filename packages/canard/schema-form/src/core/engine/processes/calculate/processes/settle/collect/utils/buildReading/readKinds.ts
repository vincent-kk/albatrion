import type { Reading } from '../../../../../structures/contract/types/formEngine';

/**
 * Preserve a reading's accepted-kinds array when its contents agree with the preceding boundary.
 * @param previous - The last published kinds, from an earlier array.
 * @param current - The current selection's kinds.
 * @returns The unchanged array by identity, or the current array.
 */
export function readKinds(previous: Reading['kinds'], current: Reading['kinds']): Reading['kinds'] {
  return previous.length === current.length && previous.every((kind, index) => current[index] === kind) ? previous : current;
}
