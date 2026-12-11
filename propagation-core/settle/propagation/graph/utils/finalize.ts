import { LEVEL_SPAN } from '../../constants/levelSpan';
import { ARRAY, GATE, LEAF, OBJECT } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';
import { refuseUnsupported } from '../../utils/errors/refuseUnsupported';
import { collectDependencies } from './collectDependencies';
import { isRelationNode } from './isRelationNode';
import { rankCrossLoops } from './rankCrossLoops';

/**
 * Completes a compiled static graph and the templates under it: its readers, which containers are produced (read by
 * a formula, or inside one), the rank of every occurrence, and its loops. Ranks come from the strongly connected
 * components of the dependency relation, so a component is ranked after every component it reads and a loop's
 * members share one rank; occurrences behind a produced array are ranked late, after the enclosed regions.
 * Sets `produced`, `readers`, `rank`, `loopOf`, `loops` and `xmember` of `g`, and recurses into templates.
 * @param g - A graph whose reads, kinds, parents, gates and templates are compiled.
 * @param rootProduced - Whether `g` is an item template of a produced array, so its root container is produced.
 * @param active - The graphs being finalized on the current recursion path; a repeat visit (a recursive template)
 * returns at once.
 * @throws "unsupported: ..." via refuseUnsupported for a container read over a recursive template, a loop through
 * a flag or container (MODEL 222), a prefix template reading a late occurrence, or an unsupported cross-region loop.
 */
export function finalize(
  g: Graph,
  rootProduced: boolean,
  active: Set<Graph>,
): void {
  if (active.has(g)) {
    if (rootProduced)
      refuseUnsupported('a container read over a recursive template');
    return;
  }
  active.add(g);
  g.xmember = new Array(g.count).fill(null);
  const level = g.level;
  // Read containers (own expressions and templates' external reads), closed downwards.
  const read = new Array<boolean>(g.count).fill(false);
  for (let id = 0; id < g.count; id++)
    for (const r of g.reads[id]) if (r < g.count) read[r] = true;
  for (const T of g.template)
    if (T !== null)
      for (const e of T.externals) if (e < g.count) read[e] = true;
  for (const pre of g.prefix)
    for (const T of pre ?? [])
      for (const e of T.externals) if (e < g.count) read[e] = true;
  for (let id = 0; id < g.count; id++) {
    const k = g.kind[id];
    const up = g.parent[id];
    g.produced.push(
      (k === OBJECT || k === ARRAY) &&
        (read[id] || (up >= 0 ? g.produced[up] : id === 0 && rootProduced)),
    );
  }
  for (let id = 0; id < g.count; id++)
    if (g.template[id] !== null)
      finalize(g.template[id]!, g.produced[id], active);
  for (let id = 0; id < g.count; id++)
    for (const P of g.prefix[id] ?? []) finalize(P, g.produced[id], active);
  for (let id = 0; id < g.count; id++) g.readers.push([]);
  for (let id = 0; id < g.count; id++)
    for (const r of g.reads[id]) if (r < g.count) g.readers[r].push(id);
  const deps = (id: number) => collectDependencies(g, id);
  const isNode = (r: number) => isRelationNode(g, r);
  // Late: ranked after the enclosed regions (a produced array, or anything that depends on one).
  const late = new Array<boolean>(g.count).fill(false);
  // Components of the relation (Tarjan in the same visit order, so an acyclic graph keeps its ranks): a
  // component is ranked after every component it reads; a loop's members share its rank.
  g.rank = new Array(g.count).fill(-1);
  g.loopOf = new Array(g.count).fill(-1);
  const index = new Int32Array(g.count).fill(-1);
  const low = new Int32Array(g.count);
  const onStack = new Uint8Array(g.count);
  const stack: number[] = [];
  let counter = 0;
  let next = 0;
  const strong = (id: number) => {
    index[id] = low[id] = counter++;
    stack.push(id);
    onStack[id] = 1;
    let self = false;
    for (const r of deps(id)) {
      if (!isNode(r)) continue;
      if (r === id) self = true;
      if (index[r] < 0) {
        strong(r);
        low[id] = Math.min(low[id], low[r]);
      } else if (onStack[r]) low[id] = Math.min(low[id], index[r]);
    }
    if (low[id] !== index[id]) return;
    const members: number[] = [];
    let m: number;
    do {
      m = stack.pop()!;
      onStack[m] = 0;
      members.push(m);
    } while (m !== id);
    const rank = next++;
    let behind = false;
    for (const x of members) {
      if (g.produced[x] && g.kind[x] === ARRAY) behind = true;
      for (const r of deps(x)) if (isNode(r) && late[r]) behind = true;
    }
    for (const x of members) {
      g.rank[x] = behind
        ? (127 - level) * LEVEL_SPAN + rank
        : level * LEVEL_SPAN + rank;
      late[x] = behind;
    }
    if (members.length === 1 && !self) return;
    // MODEL 222: derived fields and gates are run as loop members; a flag or a container in a loop is not built.
    for (const x of members)
      if (g.kind[x] !== LEAF && g.kind[x] !== GATE)
        refuseUnsupported(
          `loop through a flag or container at ${g.pointer[x]}`,
        );
    members.sort((a, b) => a - b);
    const loop = g.loops.push(members) - 1;
    for (const x of members) g.loopOf[x] = loop;
  };
  for (let id = 0; id < g.count; id++)
    if (isNode(id) && index[id] < 0) strong(id);
  // An item template reading a late occurrence that depends on its own array closes a cross-region loop.
  rankCrossLoops(g, late, deps, isNode);
  const prefixes = g.prefix.flatMap((p) => p ?? []);
  // A prefix template reading a late occurrence would order across the region boundary, as a list does: unsupported.
  for (const P of prefixes)
    for (const e of P.externals)
      if (e < g.count && late[e])
        refuseUnsupported(
          `a prefix template read of a late occurrence at ${g.pointer[e]}`,
        );
  active.delete(g);
}
