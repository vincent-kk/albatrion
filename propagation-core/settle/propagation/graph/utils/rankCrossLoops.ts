import { ARRAY, FLAG } from '../../constants/occurrenceKinds';
import type { Graph, XLoop } from '../../types/graph';
import { refuseUnsupported } from '../../utils/errors/refuseUnsupported';
import { collectDependencies } from './collectDependencies';
import { isRelationNode } from './isRelationNode';
import { markReachable } from './markReachable';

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
    if (readersOf === null) {
      readersOf = Array.from({ length: g.count }, () => [] as number[]);
      for (let id = 0; id < g.count; id++)
        if (isNode(id))
          for (const r of deps(id)) if (isNode(r)) readersOf[r].push(id);
    }
    const into = readersOf;
    const fwd = markReachable([a], (x) => into[x], g.count);
    for (const e of lateReads)
      if (!fwd[e])
        refuseUnsupported(
          `a template read of a late occurrence at ${g.pointer[e]}`,
        );
    const back = markReachable(
      lateReads,
      (x) => deps(x).filter(isNode),
      g.count,
    );
    const G: number[] = [];
    for (let x = 0; x < g.count; x++) if (fwd[x] && back[x]) G.push(x);
    const inG = new Uint8Array(g.count);
    for (const x of G) inG[x] = 1;
    const tDeps = (y: number) =>
      collectDependencies(T, y).filter((r) => isRelationNode(T, r));
    const tReaders = Array.from({ length: T.count }, () => [] as number[]);
    for (let y = 0; y < T.count; y++)
      if (isRelationNode(T, y)) for (const r of tDeps(y)) tReaders[r].push(y);
    const direct: number[] = [];
    for (let y = 0; y < T.count; y++)
      if (
        isRelationNode(T, y) &&
        T.reads[y].some(
          (r) =>
            r >= T.count &&
            T.externals[r - T.count] < g.count &&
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
        refuseUnsupported(
          `a reader of a cross-region loop outside it at ${T.pointer[y]}`,
        );
      Y.push(y);
    }
    for (const y of Y)
      if (T.kind[y] === FLAG || T.kind[y] === ARRAY || T.loopOf[y] >= 0)
        refuseUnsupported(`a cross-region loop through ${T.pointer[y]}`);
    for (const x of G)
      if (g.kind[x] === FLAG || g.loopOf[x] >= 0 || g.xmember[x] !== null)
        refuseUnsupported(`a cross-region loop through ${g.pointer[x]}`);
    let R = -1;
    for (const x of G) if (g.rank[x] > R) R = g.rank[x];
    const loop: XLoop = { g, array: a, G, T, Y };
    for (const x of G) ((g.rank[x] = R), (g.xmember[x] = loop));
    for (const y of Y) ((T.rank[y] = R), (T.xmember[y] = loop));
    found = true;
  }
  return found;
}
