import type { Graph, XLoop } from '../../../structures/graph/types/graph';
import { collectRelationReaders } from './collectRelationReaders';
import { collectInnerMembers } from './rankCrossLoops/utils/collectInnerMembers';
import { collectOuterMembers } from './rankCrossLoops/utils/collectOuterMembers';
import { refuseCrossLoopMembers } from './rankCrossLoops/utils/refuseCrossLoopMembers';

/**
 * Finds the cross-region loops between `graph` and its direct item templates and gives the members of each loop one
 * rank. A loop is the outer members of `graph` and the inner members of the template that lie on a path from
 * the array through the template's reads of a late occurrence back to that occurrence.
 * Each loop is recorded as an `XLoop` in `xmember` of every member, and the ranks of both sets are set
 * to the highest rank among the outer members.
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
  isNode: (occurrence: number) => boolean,
): boolean {
  let found = false;
  let readersOf: number[][] | null = null;
  for (let arrayOccurrence = 0; arrayOccurrence < graph.count; arrayOccurrence++) {
    const template = graph.template[arrayOccurrence];
    if (template === null) continue;
    const lateReads = template.externals.filter((externalOccurrence) => externalOccurrence < graph.count && late[externalOccurrence]);
    if (!lateReads.length) continue;
    const into = (readersOf ??= collectRelationReaders(graph, deps, isNode));
    const outerMembers = collectOuterMembers(graph, arrayOccurrence, lateReads, into, deps, isNode);
    const outerMembership = new Uint8Array(graph.count);
    for (const outerMember of outerMembers) outerMembership[outerMember] = 1;
    const innerMembers = collectInnerMembers(template, graph.count, outerMembership);
    refuseCrossLoopMembers(graph, outerMembers, template, innerMembers);
    let highestRank = -1;
    for (const outerMember of outerMembers) if (graph.rank[outerMember] > highestRank) highestRank = graph.rank[outerMember];
    const loop: XLoop = { graph, array: arrayOccurrence, outerMembers, template, innerMembers };
    for (const outerMember of outerMembers) ((graph.rank[outerMember] = highestRank), (graph.xmember[outerMember] = loop));
    for (const innerMember of innerMembers) ((template.rank[innerMember] = highestRank), (template.xmember[innerMember] = loop));
    found = true;
  }
  return found;
}
