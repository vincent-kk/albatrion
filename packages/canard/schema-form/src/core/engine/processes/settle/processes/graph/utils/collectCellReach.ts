import { CELL } from '../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../structures/graph/types/graph';
import { REFUSAL_POSITION_FEEDS_ITEMS } from '../constants/compileRefusal';
import { RankingRefusal } from './compileFormInput/utils/RankingRefusal';
import { collectRelationReaders } from './collectRelationReaders';
import { markReachable } from './markReachable';

/**
 * Rule P1a, class condition (iii): the occurrences each position cell of `graph` reaches through the ranking relation, and
 * the refusal of a cell whose reach meets a node of any item template (a template reads one of them as an external),
 * which would need the joint ranking of the form and its templates; a loop through a position read is such a form.
 * @param graph - A graph whose ranks are set by its own ranking pass (cells included as relation nodes).
 * @param deps - Dependencies of an occurrence of `graph` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `graph` takes part in the ranking relation.
 * @returns [cell, reach] per position cell of `graph`, the reach marking the cell and every occurrence ranked after it.
 * @throws "unsupported: position-feeds-items ..." via refuseUnsupported when a template reads an occurrence of a reach.
 */
export function collectCellReach(graph: Graph, deps: (id: number) => number[], isNode: (occurrence: number) => boolean): [number, Uint8Array][] {
  const cells: [number, Uint8Array][] = [];
  let readersOf: number[][] | null = null;
  for (let occurrence = 0; occurrence < graph.count; occurrence++) {
    if (graph.kind[occurrence] !== CELL) continue;
    const into = (readersOf ??= collectRelationReaders(graph, deps, isNode));
    const reach = markReachable([occurrence], (occurrence) => into[occurrence], graph.count);
    for (const itemTemplate of [...graph.template, ...graph.prefix.flat()])
      for (const externalOccurrence of itemTemplate?.externals ?? [])
        if (externalOccurrence < graph.count && reach[externalOccurrence]) throw new RankingRefusal(REFUSAL_POSITION_FEEDS_ITEMS, `position-feeds-items at ${graph.pointer[externalOccurrence]}`);
    cells.push([occurrence, reach]);
  }
  return cells;
}
