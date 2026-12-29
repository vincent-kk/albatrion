import type { BoundRanks } from './boundRanks';

/**
 * Express the rank of a declaration inside a shared template at a place that binds the template, where it is known which
 * input the declaration extends. Its rank alone does not tell that: the pieces of a definition and of one that refers to it
 * have one rank.
 * @param rank - The rank as the template carries it.
 * @param input - Index of the input it extends; -1 for none.
 * @param bound - What the ranks of the template's inputs are at the place.
 * @returns The rank below that input, or `rank` itself below none.
 */
export const rebaseRankAt = (
  rank: readonly number[],
  input: number,
  { template, place }: BoundRanks,
): readonly number[] =>
  input < 0 ? rank : [...place[input], ...rank.slice(template[input].length)];
