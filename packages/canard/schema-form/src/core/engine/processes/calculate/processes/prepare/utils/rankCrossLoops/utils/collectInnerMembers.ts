import type { Graph } from '../../../../../structures/graph/types/graph';
import { REFUSAL_LOOP } from '../../../constants/compileRefusal';
import { RankingRefusal } from '../../compileFormInput/utils/RankingRefusal';
import { collectDependencies } from '../../collectDependencies';
import { isRelationNode } from '../../isRelationNode';
import { markReachable } from '../../markReachable';

/**
 * The inner members of one cross-region loop (MODEL 222, "Order of evaluation and loops": a component with more
 * than one member is a loop): the occurrences of the item template reached from its direct reads of the outer
 * members that lead back to the template's root.
 * @param graph - The item template, ranked by its own pass.
 * @param outerCount - The occurrence count of the enclosing graph; an external below it is an enclosing occurrence.
 * @param outerMembership - Per occurrence of the enclosing graph, 1 for an outer member.
 * @returns The inner members in id order.
 * @throws "unsupported: a reader of a cross-region loop outside it ..." via refuseUnsupported when an occurrence
 * reached from the outer members does not lead back to the root.
 */
export function collectInnerMembers(
  graph: Graph,
  outerCount: number,
  outerMembership: Uint8Array,
): number[] {
  const relationDependencies = (templateOccurrence: number) =>
    collectDependencies(graph, templateOccurrence).filter((relationOccurrence) => isRelationNode(graph, relationOccurrence));
  const relationReaders = Array.from({ length: graph.count }, (): number[] => []);
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++)
    if (isRelationNode(graph, templateOccurrence)) for (const relationOccurrence of relationDependencies(templateOccurrence)) relationReaders[relationOccurrence].push(templateOccurrence);
  const direct: number[] = [];
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++)
    if (
      isRelationNode(graph, templateOccurrence) &&
      graph.reads[templateOccurrence].some(
        (readOccurrence) =>
          readOccurrence >= graph.count &&
          graph.externals[readOccurrence - graph.count] < outerCount &&
          outerMembership[graph.externals[readOccurrence - graph.count]],
      )
    )
      direct.push(templateOccurrence);
  const forwardReachable = markReachable(direct, (templateOccurrence) => relationReaders[templateOccurrence], graph.count);
  const backwardReachable = markReachable([0], relationDependencies, graph.count);
  const innerMembers: number[] = [];
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++) {
    if (!forwardReachable[templateOccurrence]) continue;
    if (!backwardReachable[templateOccurrence])
      throw new RankingRefusal(REFUSAL_LOOP, `a reader of a cross-region loop outside it at ${graph.pointer[templateOccurrence]}`,
      );
    innerMembers.push(templateOccurrence);
  }
  return innerMembers;
}
