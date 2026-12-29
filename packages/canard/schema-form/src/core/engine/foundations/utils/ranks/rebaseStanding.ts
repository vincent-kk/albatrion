import type { BoundRanks } from './boundRanks';
import { pickExtended } from './pickExtended';
import type { Standing } from './standing';

/**
 * Express where a declaration inside a shared template stands at a place that binds the template.
 * @param standing - Where it stands as the template carries it.
 * @param bound - What the ranks of the template's inputs, and the references to them, are at the place.
 * @returns Its standing below the input it extends, or `standing` itself when it extends none of them.
 */
export function rebaseStanding(
  standing: Standing,
  { template, place, depths: followed }: BoundRanks,
): Standing {
  const { rank, depths } = standing;
  let tied: number[] = [];
  for (let index = 0; index < template.length; index++) {
    if (!template[index].every((step, at) => step === rank[at])) continue;
    const longer = tied.length
      ? template[index].length - template[tied[0]].length
      : 1;
    if (longer > 0) tied = [index];
    else if (longer === 0) tied.push(index);
  }
  if (!tied.length) return standing;
  const found = followed
    ? pickExtended(tied, (index) => followed.template[index], depths)
    : tied[0];
  const below = rank.slice(template[found].length);
  const around = followed?.place[found] ?? [];
  if (!around.length) return { rank: [...place[found], ...below], depths };
  // One level for the input, and one for every pair of steps below it.
  const levels = 1 + below.length / 2;
  const own = depths.slice(-levels);
  const missing = new Array<number>(levels - own.length).fill(0);
  return {
    rank: [...place[found], ...below],
    depths: [...around.slice(0, -1), ...missing, ...own],
  };
}
