import { GATE, LEAF } from '../../../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../../../types/graph';
import { RankingRefusal } from '../../../../compileFormInput/utils/RankingRefusal';

/**
 * Records one loop of `g`: a component with more than one member, or a self-edge (MODEL 222, "Order of evaluation and
 * loops"). Its members are sorted in declaration order, appended to `loops`, and `loopOf` of each names it.
 * @param g - The graph being ranked.
 * @param members - The loop's members; sorted in place.
 * @throws "unsupported: loop through a flag or container ..." via refuseUnsupported when a member is neither a
 * derived field nor a gate, before anything is recorded.
 */
export function recordLoop(g: Graph, members: number[]): void {
  // MODEL 222: derived fields and gates are run as loop members; a flag or a container in a loop is not built.
  for (const x of members)
    if (g.kind[x] !== LEAF && g.kind[x] !== GATE)
      throw new RankingRefusal('loop', `loop through a flag or container at ${g.pointer[x]}`);
  members.sort((a, b) => a - b);
  const loop = g.loops.push(members) - 1;
  for (const x of members) g.loopOf[x] = loop;
}
