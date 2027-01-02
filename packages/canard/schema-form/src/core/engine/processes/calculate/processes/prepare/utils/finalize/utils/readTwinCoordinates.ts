import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Read the graph coordinates that may supply an address's value.
 * @param graph - The graph that owns the address.
 * @param id - The read's representative field or a non-field occurrence.
 * @returns Its supported twins, or a list with the original coordinate.
 */
export function readTwinCoordinates(graph: Graph, id: number): readonly number[] {
  return graph.selections?.get(id)?.twins ?? [id];
}
