import { ARRAY, FLAG } from '../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../types/graph';
import { RankingRefusal } from '../../compileFormInput/utils/RankingRefusal';

/**
 * Refuses a cross-region loop the compiled scope does not build (`compileFormInput` returns `loop`): one through a
 * flag or an array of the template, a flag of the enclosing graph, a member of an ordinary loop, or an enclosing
 * occurrence already in another cross-region loop. The template side is checked first.
 * @param graph - The enclosing graph.
 * @param G - The enclosing side of the loop (see `collectOuterMembers`).
 * @param T - The item template.
 * @param Y - The template side of the loop (see `collectInnerMembers`).
 * @throws "unsupported: a cross-region loop through ..." via refuseUnsupported at the first such member.
 */
export function refuseCrossLoopMembers(
  graph: Graph,
  G: readonly number[],
  T: Graph,
  Y: readonly number[],
): void {
  for (const y of Y)
    if (T.kind[y] === FLAG || T.kind[y] === ARRAY || T.loopOf[y] >= 0)
      throw new RankingRefusal('loop', `a cross-region loop through ${T.pointer[y]}`);
  for (const x of G)
    if (graph.kind[x] === FLAG || graph.loopOf[x] >= 0 || graph.xmember[x] !== null)
      throw new RankingRefusal('loop', `a cross-region loop through ${graph.pointer[x]}`);
}
