import type { PlaceOrder } from '../../../graph/types/relation';
import { placeStanding, type StandingReader } from './placeStanding';
import { readAround } from './readAround';
import type { Surroundings } from './walkSlot';

/**
 * Read where the declarations around an address stand, as the template tells them: comparable in the template, whatever the place.
 * @param order - How they stand to each other.
 * @param read - Reads where one of them stands at the place.
 */
export const readSurroundings = (
  order: PlaceOrder,
  read: StandingReader,
): Surroundings => ({
  place: (standing, end) => placeStanding(standing, order, read, end),
  isSeveral: (root) => readAround(root, order, read).isSeveral,
});
