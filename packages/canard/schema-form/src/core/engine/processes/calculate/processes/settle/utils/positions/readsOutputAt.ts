import type { PositionAddress } from '../../../../structures/graph/types/positionAddress';

/**
 * Tell whether a position cell reads the output at a step of its way: at the last place it reaches, and at a list whose
 * output can leave out the row the address ends at.
 * @param step - The number of steps taken to the place.
 * @param reached - The number of places on the way.
 * @param address - The address of the cell.
 * @returns Whether a change of the output there can change what the cell reads.
 */
export function readsOutputAt(
  step: number,
  reached: number,
  { path, trims, asksRow }: PositionAddress,
): boolean {
  if (asksRow) return false;
  return step === reached - 1 || (trims === true && step === path.length - 1);
}
