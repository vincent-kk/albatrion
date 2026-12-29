import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { RankPrefix } from '../../../../types/compileUnit';

/**
 * Find the root declaration that a declaration inside a template extends: the one with the longest beginning of its rank. A
 * reference and its target have one rank, as the first property of either has; of those it is the one that the same
 * references lead to.
 * @param start - The ranks of the root declarations (`indexRanks`).
 * @param standings - Where the root declarations stand, by their index.
 * @param standing - Where the declaration stands, expressed at the root.
 * @returns The index of the root declaration, or -1 when it extends none.
 */
export function findRoot(
  start: RankPrefix,
  standings: readonly Standing[],
  { rank, depths }: Standing,
): number {
  let prefix: RankPrefix | undefined = start;
  let roots = start.roots;
  for (const step of rank) {
    prefix = prefix.next.get(step);
    if (!prefix) break;
    roots = prefix.roots ?? roots;
  }
  if (!roots) return -1;
  if (roots.length === 1) return roots[0];
  // A run holds the target of its reference, which one reference more leads to at the last level.
  const followed = roots.filter((root) =>
    standings[root].depths.every((hops, level, levels) =>
      level === levels.length - 1 ? hops <= depths[level] : hops === depths[level],
    ),
  );
  const readLast = (root: number) => standings[root].depths.at(-1) ?? 0;
  return (followed.length ? followed : roots).reduce((one, other) =>
    readLast(other) > readLast(one) ? other : one,
  );
}
