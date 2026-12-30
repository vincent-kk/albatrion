import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import { readOnce } from './readOnce';
import type { ReadStanding } from './types/rowReader';

/**
 * Bind where a row that is not there puts a declaration of the rows of a list in it.
 * @param answer - What the place of the list tells (`PlaceAnswer.standing`).
 * @param readStanding - Reads where a declaration that the answer is compared by stands in the row, by its occurrence.
 */
export function bindAbsentStanding(
  { standing, around = [] }: Pick<PlaceAnswer, 'standing' | 'around'>,
  readStanding: (occurrence: number) => ReadStanding,
): ReadStanding {
  // What a place consumes is known before the first selection.
  const standings = new Map(around.map((at) => [at, readStanding(at)]));
  return readOnce((facts) => standing?.((at) => standings.get(at)!(facts)));
}
