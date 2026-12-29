import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { readOnce } from './readOnce';
import type { Guard, ReadStanding } from './types/rowReader';

/**
 * Bind where a row that is not there puts a declaration of the rows of a list in it, from the ways that lead to it.
 * @param answer - What the place of the list tells (`PlaceAnswer.standing`).
 * @param readGuard - Reads a condition of the row as a declaration needs it.
 * @param around - Where the declarations at the root of the row stand, by the occurrence that would hold it.
 */
export function bindAbsentStanding(
  { conditionLists, standing }: PlaceAnswer,
  readGuard: (gate: GateCoordinate) => Guard,
  around: ReadonlyMap<number, ReadStanding>,
): ReadStanding {
  const ways = conditionLists.map((gates) => gates.map(readGuard));
  return readOnce((facts) =>
    standing?.(
      (way) => ways[way].every((holds) => holds(facts)),
      (occurrence) => around.get(occurrence)?.(facts),
    ),
  );
}
