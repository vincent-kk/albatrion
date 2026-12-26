import type { Graph } from '../../../graph/types/graph';

/**
 * Find the declaration of a storage route independently of any mounted instance.
 * @param graph - The compiled template containing the address.
 * @param local - A field at the address.
 * @param kind - The occurrence kind of the layout.
 * @returns The matching coordinate, or -1 when the address has no such layout.
 */
export function readLayoutCoordinate(graph: Graph, local: number, kind: number): number {
  if (graph.kind[local] === kind) return local;
  return graph.selections?.get(local)?.twins.find((twin) => graph.kind[twin] === kind) ?? -1;
}
