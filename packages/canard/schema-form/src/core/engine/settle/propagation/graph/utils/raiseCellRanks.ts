import { LEVEL_SPAN } from '../../constants/levelSpan';
import type { Graph } from '../../types/graph';

/**
 * Rule P1a, R6, after `rankCrossLoops`: a position cell ranks at least at the base of its graph's late ranks and above
 * every node of a template on its address, since it reads a target inside them; when that raises the cell, the
 * cell's whole reach (the components ranked after it) moves up by the same amount, so every edge between them keeps
 * its order and the cell's readers still rank after it.
 * @param graph - A finalized graph; `rank` of its cells and of their reaches is raised.
 * @param cells - [cell, reach] per position cell of `graph` (see `collectCellReach`).
 */
export function raiseCellRanks(graph: Graph, cells: readonly [number, Uint8Array][]): void {
  for (const [c, reach] of cells) {
    let need = (127 - graph.level) * LEVEL_SPAN;
    for (const T of graph.position[c]!.templates)
      for (const r of T.rank) if (r + 1 > need) need = r + 1;
    const delta = need - graph.rank[c];
    if (delta <= 0) continue;
    for (let x = 0; x < graph.count; x++) if (reach[x]) graph.rank[x] += delta;
  }
}
