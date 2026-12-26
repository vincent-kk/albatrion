import { CELL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { REFUSAL_POSITION_FEEDS_ITEMS } from '../../../constants/compileRefusal';
import { collectDependencies } from './collectDependencies';
import { collectRelationReaders } from './collectRelationReaders';
import { RankingRefusal } from '../../compileGraph/utils/RankingRefusal';
import { isRelationNode } from './isRelationNode';
import { markReachable } from './markReachable';

/**
 * Refuse a position cell that something in an item template depends on, directly or through other rules.
 * @param graph - A graph whose reads, readers and produced marks are complete.
 * @throws RankingRefusal `position-feeds-items` when a template reads an occurrence the cell reaches.
 */
export function refuseCellReach(graph: Graph): void {
  const cells = graph.kind.flatMap((kind, id) => (kind === CELL ? [id] : []));
  if (cells.length === 0) return;
  const readers = collectRelationReaders(
    graph,
    (id) => collectDependencies(graph, id),
    (id) => isRelationNode(graph, id),
  );
  const reach = markReachable(cells, (id) => readers[id], graph.count);
  for (const template of [...graph.template, ...graph.prefix.flat()])
    for (const external of template?.externals ?? [])
      if (external < graph.count && reach[external])
        throw new RankingRefusal(
          REFUSAL_POSITION_FEEDS_ITEMS,
          `position-feeds-items at ${graph.pointer[external]}`,
        );
}
