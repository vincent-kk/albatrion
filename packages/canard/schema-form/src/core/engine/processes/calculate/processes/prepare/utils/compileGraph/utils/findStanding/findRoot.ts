import { pickExtended } from '../../../../../../../../foundations/utils/ranks/pickExtended';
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
  return roots
    ? pickExtended(roots, (root) => standings[root].depths, depths)
    : -1;
}
