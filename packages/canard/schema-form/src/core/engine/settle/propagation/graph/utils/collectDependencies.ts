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
 * @param g - A graph whose reads, children and produced flags are already set.
 * @param id - An occurrence local to `g`.
 * @returns Local occurrence ids, possibly with repeats, in discovery order.
 */
export function collectDependencies(g: Graph, id: number): number[] {
  const local = g.reads[id].filter((r) => r < g.count);
  const out: number[] = [];
  const gate = g.boundGates?.get(id);
  const raw = gate?.rawTarget;
  for (const r of local) {
    if (r !== raw || (g.formula[r] && !gate?.storedHost)) out.push(...readTwinCoordinates(g, r));
    out.push(...collectGateChain(g, r));
    const selection = g.selections?.get(r);
    if (r !== raw && selection?.affectsOutput && r !== selection.occurrence) out.push(selection.occurrence);
  }
  if (gate) collectGuardDependencies(g, gate, out);
  readSelectionDependencies(g, id, out);
  if (g.kind[id] === LEAF) out.push(...collectGateChain(g, id));
  if (g.produced[id]) {
    out.push(...collectGateChain(g, id));
    for (const c of g.children[id])
      if (g.kind[c] !== VIRTUAL) out.push(c, ...collectGateChain(g, c));
  }
  return out;
}
