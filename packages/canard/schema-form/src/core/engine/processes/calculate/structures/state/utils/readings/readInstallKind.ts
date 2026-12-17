import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { Graph } from '../../../graph/types/graph';

/**
 * Select the working route of a mixed container's incoming source (MODEL 84, 279).
 * @param graph - The mixed container's compiled declaration.
 * @param local - The receiving coordinate.
 * @param value - The incoming portion, including absence.
 * @returns The route the container must use to install this source.
 */
export function readInstallKind(graph: Graph, local: number, value: unknown): number {
  if (Array.isArray(value)) return ARRAY;
  if (typeof value === 'object' && value !== null) return OBJECT;
  return graph.kind[local];
}
