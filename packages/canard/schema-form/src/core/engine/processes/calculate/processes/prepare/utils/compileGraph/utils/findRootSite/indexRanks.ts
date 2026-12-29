import type { RankPrefix } from '../../../../types/compileUnit';

/**
 * Index the ranks of the root declarations of a template step by step, so that a rank below finds its root in one descent.
 * A template asks this for every way to every field in it.
 * @param ranks - The ranks by root declaration. Of equal ones the first is found.
 * @returns The empty prefix, from which every rank descends.
 */
export function indexRanks(
  ranks: readonly (readonly number[])[],
): RankPrefix {
  const start: RankPrefix = { next: new Map() };
  ranks.forEach((rank, index) => {
    let at = start;
    for (const step of rank) {
      const known = at.next.get(step);
      const next: RankPrefix = known ?? { next: new Map() };
      if (!known) at.next.set(step, next);
      at = next;
    }
    at.root ??= index;
  });
  return start;
}
