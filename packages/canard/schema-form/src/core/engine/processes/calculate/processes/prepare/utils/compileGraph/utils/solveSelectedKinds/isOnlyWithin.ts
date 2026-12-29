import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { type OpenPlaces, readWithin } from './readWithin';

/**
 * Tell whether every open way to a piece lies in an open alternative, so that its type narrows that one and not the field.
 * @param input - The piece.
 * @param places - The alternatives around the pieces by their open ways, where they are known.
 */
export const isOnlyWithin = (
  input: ContributionInput,
  places?: OpenPlaces,
): boolean => {
  const within = readWithin(input, places);
  return within !== undefined && !within.includes(undefined);
};
