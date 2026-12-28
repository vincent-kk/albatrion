import type { Graph } from '../../../../../structures/graph/types/graph';
import { mayTrim } from '../../mayTrim';

/**
 * Index only branches that can reach an attached occurrence through a projected mask.
 * @param root - The observing layout.
 * @param graphs - Completed templates in outermost-first order.
 */
export function markInjectionReach(root: Graph, graphs: Iterable<Graph>): void {
  const layout = [...graphs].reverse();
  if (!layout.some(hasTrimmedList)) return;
  root.hasMaskedInjections = true;
  let grew: boolean;
  do {
    grew = false;
    for (const graph of layout) {
      const reached = graph.injectionReach ??= new Set();
      for (let id = graph.count - 1; id >= 0; id--) {
        if (reached.has(id) || !hasReach(graph, id, reached)) continue;
        reached.add(id);
        grew = true;
      }
    }
  } while (grew && root.hasRecursiveLayout);
}

/** A subscription at the field or below any of its declared routes. */
function hasReach(graph: Graph, id: number, reached: ReadonlySet<number>): boolean {
  return graph.injectionRules?.has(id) === true || graph.children[id].some((child) => reached.has(child)) ||
    graph.template[id]?.injectionReach?.has(0) === true || graph.prefix[id]?.some((template) => template.injectionReach?.has(0)) === true ||
    graph.propertyRegions?.get(id)?.injectionReach?.has(0) === true;
}

/** A list whose end some declaration cuts off, by its fixed options or by a piece that can apply later. */
function hasTrimmedList(graph: Graph): boolean {
  if (graph.omitTrailingEmpty?.size) return true;
  for (const id of graph.selections?.keys() ?? [])
    if (mayTrim([graph, id])) return true;
  return false;
}
