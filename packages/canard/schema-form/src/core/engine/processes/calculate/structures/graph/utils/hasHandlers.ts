import type { Graph } from '../types/graph';

/**
 * Tell whether a form declares a handler anywhere.
 * @param graph - The graph of the root.
 * @returns Whether some field has a handler, also one that is not selected or not laid out now.
 */
export const hasHandlers = (graph: Graph): boolean =>
  graph.injectionFacts !== undefined;
