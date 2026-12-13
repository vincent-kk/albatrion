import type { Graph } from '../../../../types/graph';
import { RankingRefusal } from '../../compileFormInput/utils/RankingRefusal';
import { markReachable } from '../../markReachable';

/**
 * The enclosing side G of one cross-region loop (MODEL 222, "Order of evaluation and loops": a component with more
 * than one member is a loop): the occurrences of `g` on a path from the array through its readers to a late
 * occurrence its item template reads.
 * @param g - The enclosing graph, ranked by its own pass.
 * @param a - The array occurrence whose item template reads late occurrences.
 * @param lateReads - The late occurrences of `g` the template reads, in its externals order.
 * @param into - Per occurrence of `g`, its readers in the ranking relation (see `collectRelationReaders`).
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 * @returns The members of G in id order.
 * @throws "unsupported: a template read of a late occurrence ..." via refuseUnsupported when a late read is not
 * reached from the array.
 */
export function collectOuterMembers(
  g: Graph,
  a: number,
  lateReads: number[],
  into: readonly number[][],
  deps: (id: number) => number[],
  isNode: (r: number) => boolean,
): number[] {
  const fwd = markReachable([a], (x) => into[x], g.count);
  for (const e of lateReads)
    if (!fwd[e])
      throw new RankingRefusal('loop', `a template read of a late occurrence at ${g.pointer[e]}`,
      );
  const back = markReachable(
    lateReads,
    (x) => deps(x).filter(isNode),
    g.count,
  );
  const G: number[] = [];
  for (let x = 0; x < g.count; x++) if (fwd[x] && back[x]) G.push(x);
  return G;
}
