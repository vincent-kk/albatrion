import { LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';
import { readSelectionDependencies } from './readSelectionDependencies';
import { readTwinCoordinates } from './finalize/utils/readTwinCoordinates';
import { collectGuardDependencies } from './collectGuardDependencies';
import { collectGateChain } from './collectGateChain';

/**
 * Lists the occurrences that `id` is ranked after: what it reads and every gate deciding the liveness of what it
 * reads (and, for a derived field, of itself, since appearance makes it stale). A produced container follows its
 * children's outputs and the gates on their liveness and its own. External reads are left out.
 * @param graph - A graph whose reads, children and produced flags are already set.
 * @param id - An occurrence local to `graph`.
 * @returns Local occurrence ids, possibly with repeats, in discovery order.
 */
export function collectDependencies(graph: Graph, id: number): number[] {
  const local = graph.reads[id].filter((r) => r < graph.count);
  const out: number[] = [];
  const gate = graph.boundGates?.get(id);
  const raw = gate?.rawTarget;
  for (const r of local) {
    if (r !== raw || (graph.formula[r] && !gate?.storedHost)) out.push(...readTwinCoordinates(graph, r));
    out.push(...collectGateChain(graph, r));
    const selection = graph.selections?.get(r);
    if (r !== raw && selection?.affectsOutput && r !== selection.occurrence) out.push(selection.occurrence);
  }
  if (gate) collectGuardDependencies(graph, gate, out);
  readSelectionDependencies(graph, id, out);
  if (graph.kind[id] === LEAF) out.push(...collectGateChain(graph, id));
  if (graph.produced[id]) {
    out.push(...collectGateChain(graph, id));
    for (const c of graph.children[id])
      if (graph.kind[c] !== VIRTUAL) out.push(c, ...collectGateChain(graph, c));
  }
  return out;
}
