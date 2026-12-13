import type { Graph, XLoop } from '../../types/graph';
import { collectRelationReaders } from './collectRelationReaders';
import { collectInnerMembers } from './rankCrossLoops/utils/collectInnerMembers';
import { collectOuterMembers } from './rankCrossLoops/utils/collectOuterMembers';
import { refuseCrossLoopMembers } from './rankCrossLoops/utils/refuseCrossLoopMembers';

/**
 * Finds the cross-region loops between `graph` and its direct item templates and gives the members of each loop one
 * rank. A loop is the set G of `graph` occurrences and the set Y of the template's occurrences that lie on a path from
 * the array through the template's reads of a late occurrence back to that occurrence.
 * Each loop is recorded as an `XLoop` in `xmember` of every member of G and Y, and the ranks of both sets are set
 * to the highest rank in G.
 * @param graph - A graph whose ranks, loops and `xmember` are already set by its own ranking pass.
 * @param late - Per occurrence, whether it is ranked after the enclosed regions.
 * @param deps - Dependencies of an occurrence of `graph` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `graph` takes part in the ranking relation.
 * @returns Whether at least one cross-region loop was found.
 * @throws "unsupported: ..." via refuseUnsupported when a template reads a late occurrence outside the loop, a
 * reader of the loop lies outside it, or a loop passes through a flag, an array or an ordinary loop member.
 */
export function rankCrossLoops(
  graph: Graph,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (r: number) => boolean,
): boolean {
  let found = false;
  let readersOf: number[][] | null = null;
  for (let a = 0; a < graph.count; a++) {
    const T = graph.template[a];
    if (T === null) continue;
    const lateReads = T.externals.filter((e) => e < graph.count && late[e]);
    if (!lateReads.length) continue;
    const into = (readersOf ??= collectRelationReaders(graph, deps, isNode));
    const G = collectOuterMembers(graph, a, lateReads, into, deps, isNode);
    const inG = new Uint8Array(graph.count);
    for (const x of G) inG[x] = 1;
    const Y = collectInnerMembers(T, graph.count, inG);
    refuseCrossLoopMembers(graph, G, T, Y);
    let R = -1;
    for (const x of G) if (graph.rank[x] > R) R = graph.rank[x];
    const loop: XLoop = { g: graph, array: a, G, T, Y };
    for (const x of G) ((graph.rank[x] = R), (graph.xmember[x] = loop));
    for (const y of Y) ((T.rank[y] = R), (T.xmember[y] = loop));
    found = true;
  }
  return found;
}
