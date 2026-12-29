import type { BoundRanks } from './boundRanks';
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
  const extendsRank = (index: number) =>
    template[index].every((step, at) => step === rank[at]);
  // The last level is the one of the input itself, where a declaration can be the target of it.
  const extendsReferences = (index: number) =>
    followed?.template[index].every(
      (hops, at, levels) => at === levels.length - 1 || hops === depths[at],
    ) === true;
  let found = -1;
  for (let index = 0; index < template.length; index++) {
    const longer =
      found < 0 ? 1 : template[index].length - template[found].length;
    if (longer < 0 || !extendsRank(index)) continue;
    if (longer || (!extendsReferences(found) && extendsReferences(index)))
      found = index;
  }
  if (found < 0) return standing;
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
