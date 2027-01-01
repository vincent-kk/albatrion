import type { PlaceOrder, PlacedStanding } from '../../../graph/types/relation';
import type { StandingReader } from './placeStanding';

/** Read where a declaration around stands: at the place where conditions can change it, else where the template was compiled. */
export function readAround(
  root: number,
  { compiledStandings, read: occurrences }: PlaceOrder,
  read: StandingReader,
): PlacedStanding {
  const occurrence = occurrences.get(root);
  return (occurrence !== undefined && read(occurrence)) || compiledStandings[root];
}
