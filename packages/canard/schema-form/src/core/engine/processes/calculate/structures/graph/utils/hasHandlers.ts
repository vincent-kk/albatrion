import type { Graph } from '../types/graph';

/**
 * Tell whether a form declares a handler anywhere. The answer only saves work: what handlers would read is not noted, and
 * each formula is installed by itself. Both ways give the same, which `unrelatedDeclarations.workload.test.ts` compares
 * beside a handler that writes nothing. Answered with yes for every form, `load` makes 5,833 calls more at 64 rows and
 * 24,333 at 256, and a leaf write 354, all more than the engine may make there.
 * @param graph - The graph of the root.
 * @returns Whether some field has a handler, also one that is not selected or not laid out now.
 */
export const hasHandlers = (graph: Graph): boolean =>
  graph.injectionFacts !== undefined;
