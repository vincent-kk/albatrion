import type { Graph } from '../../../structures/graph/types/graph';
import { REFUSAL_LOOP } from '../constants/compileRefusal';
import { RankingRefusal } from './compileFormInput/utils/RankingRefusal';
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
 * Sets `produced`, `readers`, `rank`, `loopOf`, `loops` and `xmember` of `graph`, and recurses into templates.
 * @param graph - A graph whose reads, kinds, parents, gates and templates are compiled.
 * @param rootProduced - Whether `graph` is an item template of a produced array, so its root container is produced.
 * @param active - The graphs being finalized on the current recursion path; a repeat visit (a recursive template)
 * returns at once.
 * @param complete - Templates already bound and ranked through a shared reference.
 * @throws "unsupported: ..." via refuseUnsupported for a container read over a recursive template, a loop through
 * a flag or container (MODEL 222), a prefix template reading a late occurrence, an unsupported cross-region loop, or
 * a position cell whose reach feeds an item template (rule P1a (iii), `position-feeds-items`).
 */
export function finalize(
  graph: Graph,
  rootProduced: boolean,
  active: Set<Graph>,
  complete = new Set<Graph>(),
): void {
  if (active.has(graph)) {
    if (rootProduced)
      throw new RankingRefusal(REFUSAL_LOOP, 'a container read over a recursive template');
    return;
  }
  if (complete.has(graph)) return;
  active.add(graph);
  bindUnindexedLayout(graph, active.size === 1);
  graph.xmember = new Array(graph.count).fill(null);
  markProduced(graph, markReadContainers(graph), rootProduced);
  for (let id = 0; id < graph.count; id++)
    if (graph.template[id] !== null)
      finalize(graph.template[id]!, graph.produced[id], active, complete);
  for (let id = 0; id < graph.count; id++)
    for (const prefixGraph of graph.prefix[id] ?? []) finalize(prefixGraph, graph.produced[id], active, complete);
  for (const [id, region] of graph.propertyRegions ?? []) finalize(region, graph.produced[id], active, complete);
  for (let id = 0; id < graph.count; id++) graph.readers.push([]);
  for (let id = 0; id < graph.count; id++)
    for (const readOccurrence of graph.reads[id]) if (readOccurrence < graph.count)
      for (const reader of readTwinCoordinates(graph, readOccurrence)) graph.readers[reader].push(id);
  const deps = (id: number) => collectDependencies(graph, id);
  const isNode = (occurrence: number) => isRelationNode(graph, occurrence);
  // Late: ranked after the enclosed regions (a produced array, or anything that depends on one).
  const late = new Array<boolean>(graph.count).fill(false);
  rankComponents(graph, late, deps, isNode);
  const cells = collectCellReach(graph, deps, isNode);
  // An item template reading a late occurrence that depends on its own array closes a cross-region loop.
  rankCrossLoops(graph, late, deps, isNode);
  raiseCellRanks(graph, cells);
  const prefixes = graph.prefix.flatMap((prefixTemplates) => prefixTemplates ?? []);
  // A prefix template reading a late occurrence would order across the region boundary, as a list does: unsupported.
  refuseLatePrefixes(graph, prefixes, late);
  active.delete(graph);
  complete.add(graph);
}

/** Refuse a prefix whose external would be evaluated after entering its array. */
function refuseLatePrefixes(graph: Graph, prefixes: readonly Graph[], late: readonly boolean[]): void {
  for (const prefixGraph of prefixes)
    for (const externalOccurrence of prefixGraph.externals)
      if (externalOccurrence < graph.count && late[externalOccurrence])
        throw new RankingRefusal(REFUSAL_LOOP, `a prefix template read of a late occurrence at ${graph.pointer[externalOccurrence]}`,
        );
}
