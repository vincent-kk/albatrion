import { ARRAY, FLAG } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { REFUSAL_LOOP } from '../../../constants/compileRefusal';
import { RankingRefusal } from '../../compileFormInput/utils/RankingRefusal';

/**
 * Refuses a cross-region loop the compiled scope does not build (`compileFormInput` returns `loop`): one through a
 * flag or an array of the template, a flag of the enclosing graph, a member of an ordinary loop, or an enclosing
 * occurrence already in another cross-region loop. The template side is checked first.
 * @param graph - The enclosing graph.
 * @param outerMembers - The enclosing side of the loop (see `collectOuterMembers`).
 * @param template - The item template.
 * @param innerMembers - The template side of the loop (see `collectInnerMembers`).
 * @throws "unsupported: a cross-region loop through ..." via refuseUnsupported at the first such member.
 */
export function refuseCrossLoopMembers(
  graph: Graph,
  outerMembers: readonly number[],
  template: Graph,
  innerMembers: readonly number[],
): void {
  for (const innerMember of innerMembers)
    if (template.kind[innerMember] === FLAG || template.kind[innerMember] === ARRAY || template.loopOf[innerMember] >= 0)
      throw new RankingRefusal(REFUSAL_LOOP, `a cross-region loop through ${template.pointer[innerMember]}`);
  for (const outerMember of outerMembers)
    if (graph.kind[outerMember] === FLAG || graph.loopOf[outerMember] >= 0 || graph.xmember[outerMember] !== null)
      throw new RankingRefusal(REFUSAL_LOOP, `a cross-region loop through ${graph.pointer[outerMember]}`);
}
