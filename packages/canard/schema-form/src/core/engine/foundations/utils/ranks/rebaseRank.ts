import type { BoundRanks } from './boundRanks';

/**
 * Express the rank of a declaration inside a shared template at a place that binds the template.
 * @param rank - The rank as the template carries it.
 * @param bound - What the ranks of the template's inputs are at the place.
 * @returns The rank below the input it extends, or `rank` itself when it extends none of them.
 */
export function rebaseRank(
  rank: readonly number[],
  { template, place }: BoundRanks,
): readonly number[] {
  let found = -1;
  for (let index = 0; index < template.length; index++) {
    const order = template[index];
    if (
      (found < 0 || order.length > template[found].length) &&
      order.every((step, at) => step === rank[at])
    )
      found = index;
  }
  return found < 0
    ? rank
    : [...place[found], ...rank.slice(template[found].length)];
}
