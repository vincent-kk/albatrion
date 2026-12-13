import type { Graph } from '../../types/graph';
import { bindCoordinates } from './compileFormInput/utils/compileRoot/bindCoordinates';
import { refuseUnsupported } from '../../utils/errors/refuseUnsupported';
import { collectCellReach } from './collectCellReach';
import { collectDependencies } from './collectDependencies';
import { isRelationNode } from './isRelationNode';
import { raiseCellRanks } from './raiseCellRanks';
import { rankCrossLoops } from './rankCrossLoops';
import { bindUnindexedLayout } from './finalize/utils/bindUnindexedLayout';
import { markProduced } from './finalize/utils/markProduced';
import { markReadContainers } from './finalize/utils/markReadContainers';
import { readTwinCoordinates } from './finalize/utils/readTwinCoordinates';
import { rankComponents } from './finalize/utils/rankComponents';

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
 * @param complete - Templates already bound and ranked through a shared reference.
 * @param bindDispatch - The raw-graph route binds dispatch here. Contract admission binds it after resolving declarations.
 * @throws "unsupported: ..." via refuseUnsupported for a container read over a recursive template, a loop through
 * a flag or container (MODEL 222), a prefix template reading a late occurrence, an unsupported cross-region loop, or
 * a position cell whose reach feeds an item template (rule P1a (iii), `position-feeds-items`).
 */
export function finalize(
  g: Graph,
  rootProduced: boolean,
  active: Set<Graph>,
  complete = new Set<Graph>(),
  bindDispatch = true,
): void {
  if (active.has(g)) {
    if (rootProduced)
      refuseUnsupported('a container read over a recursive template');
    return;
  }
  if (complete.has(g)) return;
  active.add(g);
  bindUnindexedLayout(g, active.size === 1);
  g.xmember = new Array(g.count).fill(null);
  markProduced(g, markReadContainers(g), rootProduced);
  for (let id = 0; id < g.count; id++)
    if (g.template[id] !== null)
      finalize(g.template[id]!, g.produced[id], active, complete);
  for (let id = 0; id < g.count; id++)
    for (const P of g.prefix[id] ?? []) finalize(P, g.produced[id], active, complete);
  for (const [id, region] of g.propertyRegions ?? []) finalize(region, g.produced[id], active, complete);
  for (let id = 0; id < g.count; id++) g.readers.push([]);
  for (let id = 0; id < g.count; id++)
    for (const r of g.reads[id]) if (r < g.count)
      for (const reader of readTwinCoordinates(g, r)) g.readers[reader].push(id);
  const deps = (id: number) => collectDependencies(g, id);
  const isNode = (r: number) => isRelationNode(g, r);
  // Late: ranked after the enclosed regions (a produced array, or anything that depends on one).
  const late = new Array<boolean>(g.count).fill(false);
  rankComponents(g, late, deps, isNode);
  const cells = collectCellReach(g, deps, isNode);
  // An item template reading a late occurrence that depends on its own array closes a cross-region loop.
  rankCrossLoops(g, late, deps, isNode);
  raiseCellRanks(g, cells);
  const prefixes = g.prefix.flatMap((p) => p ?? []);
  // A prefix template reading a late occurrence would order across the region boundary, as a list does: unsupported.
  refuseLatePrefixes(g, prefixes, late);
  active.delete(g);
  complete.add(g);
  if (bindDispatch && active.size === 0) bindCoordinates(g, [...complete], g.contractGates === true);
}

/** Refuse a prefix whose external would be evaluated after entering its array. */
function refuseLatePrefixes(g: Graph, prefixes: readonly Graph[], late: readonly boolean[]): void {
  for (const P of prefixes)
    for (const e of P.externals)
      if (e < g.count && late[e])
        refuseUnsupported(
          `a prefix template read of a late occurrence at ${g.pointer[e]}`,
        );
}
