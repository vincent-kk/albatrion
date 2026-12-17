import { GATE, LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import { REFUSAL_LOOP } from '../../../../../constants/compileRefusal';
import { RankingRefusal } from '../../../../compileFormInput/utils/RankingRefusal';

/**
 * Records one loop of `graph`: a component with more than one member, or a self-edge (MODEL 222, "Order of evaluation and
 * loops"). Its members are sorted in declaration order, appended to `loops`, and `loopOf` of each names it.
 * @param graph - The graph being ranked.
 * @param members - The loop's members; sorted in place.
 * @throws "unsupported: loop through a flag or container ..." via refuseUnsupported when a member is neither a
 * derived field nor a gate, before anything is recorded.
 */
export function recordLoop(graph: Graph, members: number[]): void {
  // MODEL 222: derived fields and gates are run as loop members; a flag or a container in a loop is not built.
  for (const member of members)
    if (graph.kind[member] !== LEAF && graph.kind[member] !== GATE)
      throw new RankingRefusal(REFUSAL_LOOP, `loop through a flag or container at ${graph.pointer[member]}`);
  members.sort((left, right) => left - right);
  const loop = graph.loops.push(members) - 1;
  for (const member of members) graph.loopOf[member] = loop;
}
