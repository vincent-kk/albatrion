import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';

/**
 * Find a named or positional route over an address's candidate layouts.
 * @param graph - The graph being compiled.
 * @param field - The representative occurrence at the current address.
 * @param step - The authored address step.
 * @returns The layout offering the route and its named child, or -1 when absent.
 */
export function readLayoutStep(graph: Graph, field: number, step: string | number): [number, number] {
  const layouts = [field, ...(graph.twinsBefore[field] ?? []), ...(graph.twinsAfter[field] ?? [])];
  for (const layout of layouts) {
    const child = graph.childByKey[layout]?.get(String(step))?.[0];
    if (child !== undefined) return [layout, child];
  }
  for (const layout of layouts) if (graph.kind[layout] === ARRAY) return [layout, -1];
  return [-1, -1];
}
