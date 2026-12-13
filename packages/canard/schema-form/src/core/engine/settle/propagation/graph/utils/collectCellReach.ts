import { CELL } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';
import { RankingRefusal } from './compileFormInput/utils/RankingRefusal';
import { collectRelationReaders } from './collectRelationReaders';
import { markReachable } from './markReachable';

/**
 * Rule P1a, class condition (iii): the occurrences each position cell of `g` reaches through the ranking relation, and
 * the refusal of a cell whose reach meets a node of any item template (a template reads one of them as an external),
 * which would need the joint ranking of the form and its templates; a loop through a position read is such a form.
 * @param g - A graph whose ranks are set by its own ranking pass (cells included as relation nodes).
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 * @returns [cell, reach] per position cell of `g`, the reach marking the cell and every occurrence ranked after it.
 * @throws "unsupported: position-feeds-items ..." via refuseUnsupported when a template reads an occurrence of a reach.
 */
export function collectCellReach(g: Graph, deps: (id: number) => number[], isNode: (r: number) => boolean): [number, Uint8Array][] {
  const cells: [number, Uint8Array][] = [];
  let readersOf: number[][] | null = null;
  for (let c = 0; c < g.count; c++) {
    if (g.kind[c] !== CELL) continue;
    const into = (readersOf ??= collectRelationReaders(g, deps, isNode));
    const reach = markReachable([c], (x) => into[x], g.count);
    for (const T of [...g.template, ...g.prefix.flat()])
      for (const e of T?.externals ?? [])
        if (e < g.count && reach[e]) throw new RankingRefusal('position-feeds-items', `position-feeds-items at ${g.pointer[e]}`);
    cells.push([c, reach]);
  }
  return cells;
}
