import { pickExtended } from '../../../../../../../../foundations/utils/ranks/pickExtended';
import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { RankPrefix } from '../../../../types/compileUnit';

/**
 * Find the declaration that another one extends, among those that can stand at several places: the one with the longest beginning
 * of its rank. A reference and its target have one rank, as the first property of either has; of those it is the one that the
 * same references lead to. A declaration at the root of a template extends one of the root, whatever its references.
 * @param start - The ranks (`indexRanks`).
 * @param standings - Where the declarations stand, by their index.
 * @param standing - Where the one that extends stands, expressed at the root.
 * @param accept - Tells which declarations can lie around it.
 * @param headCount - How many of the declarations stand at the root.
 * @returns The index of the declaration, or -1 when it extends none.
 */
export function findRoot(
  start: RankPrefix,
  standings: readonly Standing[],
  { rank, depths }: Standing,
  accept: (root: number) => boolean,
  headCount: number,
): number {
  const levels = [start];
  for (const step of rank) {
    const next = levels[levels.length - 1].next.get(step);
    if (!next) break;
    levels.push(next);
  }
  let fallback: number | undefined;
  for (const { roots = [] } of levels.reverse()) {
    // A reference that says nothing holds no field, so what it leads to counts, which is noted later.
    const tied = roots.filter(accept).reverse();
    if (tied.length === 0) continue;
    const found = pickExtended(tied, (root) => standings[root].depths, depths);
    if (isFollowed(standings[found].depths, depths)) return found;
    if (found < headCount) fallback ??= found;
  }
  return fallback ?? -1;
}

/** Tell whether the references that lead to a declaration lead to another one through it. */
const isFollowed = (
  around: Standing['depths'],
  depths: Standing['depths'],
): boolean =>
  around.every((hops, level) =>
    level === around.length - 1
      ? hops <= (depths[level] ?? 0)
      : hops === (depths[level] ?? 0),
  );
