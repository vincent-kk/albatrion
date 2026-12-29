import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';

/** The open alternatives around the pieces of a selection by their open ways (`AppliedContributions.within`). */
export type OpenPlaces = ReadonlyMap<
  ContributionInput,
  NonNullable<ContributionInput['within']>
>;

/**
 * Read the open alternatives around a piece.
 * @param input - The piece.
 * @param places - Those of the open ways; without an entry every way counts.
 * @returns The alternatives, undefined among them for a way that none holds, or undefined for a piece in none.
 */
export const readWithin = (
  input: ContributionInput,
  places?: OpenPlaces,
): ContributionInput['within'] => places?.get(input) ?? input.within;
