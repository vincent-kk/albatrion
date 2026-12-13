import type { Graph, XLoop } from '../../types/graph';
import { collectRelationReaders } from './collectRelationReaders';
import { collectInnerMembers } from './rankCrossLoops/utils/collectInnerMembers';
import { collectOuterMembers } from './rankCrossLoops/utils/collectOuterMembers';
import { refuseCrossLoopMembers } from './rankCrossLoops/utils/refuseCrossLoopMembers';

/**
 * Finds the cross-region loops between `g` and its direct item templates and gives the members of each loop one
 * rank. A loop is the set G of `g` occurrences and the set Y of the template's occurrences that lie on a path from
 * the array through the template's reads of a late occurrence back to that occurrence.
 * Each loop is recorded as an `XLoop` in `xmember` of every member of G and Y, and the ranks of both sets are set
 * to the highest rank in G.
 * @param g - A graph whose ranks, loops and `xmember` are already set by its own ranking pass.
 * @param late - Per occurrence, whether it is ranked after the enclosed regions.
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 * @returns Whether at least one cross-region loop was found.
 * @throws "unsupported: ..." via refuseUnsupported when a template reads a late occurrence outside the loop, a
 * reader of the loop lies outside it, or a loop passes through a flag, an array or an ordinary loop member.
 */
export function rankCrossLoops(
  g: Graph,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (r: number) => boolean,
): boolean {
  let found = false;
  let readersOf: number[][] | null = null;
  for (let a = 0; a < g.count; a++) {
    const T = g.template[a];
    if (T === null) continue;
    const lateReads = T.externals.filter((e) => e < g.count && late[e]);
    if (!lateReads.length) continue;
    const into = (readersOf ??= collectRelationReaders(g, deps, isNode));
    const G = collectOuterMembers(g, a, lateReads, into, deps, isNode);
    const inG = new Uint8Array(g.count);
    for (const x of G) inG[x] = 1;
    const Y = collectInnerMembers(T, g.count, inG);
    refuseCrossLoopMembers(g, G, T, Y);
    let R = -1;
    for (const x of G) if (g.rank[x] > R) R = g.rank[x];
    const loop: XLoop = { g, array: a, G, T, Y };
    for (const x of G) ((g.rank[x] = R), (g.xmember[x] = loop));
    for (const y of Y) ((T.rank[y] = R), (T.xmember[y] = loop));
    found = true;
  }
  return found;
}
