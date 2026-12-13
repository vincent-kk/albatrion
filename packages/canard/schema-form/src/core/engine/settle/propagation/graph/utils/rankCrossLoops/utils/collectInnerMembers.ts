import type { Graph } from '../../../../types/graph';
import { RankingRefusal } from '../../compileFormInput/utils/RankingRefusal';
import { collectDependencies } from '../../collectDependencies';
import { isRelationNode } from '../../isRelationNode';
import { markReachable } from '../../markReachable';

/**
 * The template side Y of one cross-region loop (MODEL 222, "Order of evaluation and loops": a component with more
 * than one member is a loop): the occurrences of the item template `T` reached from its direct reads of G that lead
 * back to the template's root.
 * @param T - The item template, ranked by its own pass.
 * @param outerCount - The occurrence count of the enclosing graph; an external below it is an enclosing occurrence.
 * @param inG - Per occurrence of the enclosing graph, 1 for a member of G.
 * @returns The members of Y in id order.
 * @throws "unsupported: a reader of a cross-region loop outside it ..." via refuseUnsupported when an occurrence
 * reached from G does not lead back to the root.
 */
export function collectInnerMembers(
  T: Graph,
  outerCount: number,
  inG: Uint8Array,
): number[] {
  const tDeps = (y: number) =>
    collectDependencies(T, y).filter((r) => isRelationNode(T, r));
  const tReaders = Array.from({ length: T.count }, (): number[] => []);
  for (let y = 0; y < T.count; y++)
    if (isRelationNode(T, y)) for (const r of tDeps(y)) tReaders[r].push(y);
  const direct: number[] = [];
  for (let y = 0; y < T.count; y++)
    if (
      isRelationNode(T, y) &&
      T.reads[y].some(
        (r) =>
          r >= T.count &&
          T.externals[r - T.count] < outerCount &&
          inG[T.externals[r - T.count]],
      )
    )
      direct.push(y);
  const fwdT = markReachable(direct, (y) => tReaders[y], T.count);
  const backT = markReachable([0], tDeps, T.count);
  const Y: number[] = [];
  for (let y = 0; y < T.count; y++) {
    if (!fwdT[y]) continue;
    if (!backT[y])
      throw new RankingRefusal('loop', `a reader of a cross-region loop outside it at ${T.pointer[y]}`,
      );
    Y.push(y);
  }
  return Y;
}
