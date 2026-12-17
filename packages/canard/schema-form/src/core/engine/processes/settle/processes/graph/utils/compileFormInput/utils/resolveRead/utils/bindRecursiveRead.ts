import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../../../../structures/graph/types/recursiveRead';

/**
 * Reserve a runtime binding for a read through a recursive region (MODEL 82, 212).
 * @param graph - The reader's template.
 * @param binding - The authored argument and its local host.
 * @returns The placeholder rewritten once the template count is final.
 */
export function bindRecursiveRead(graph: Graph, binding: RecursiveRead): number {
  const index = graph.externals.push(-1) - 1;
  (graph.recursiveReads ??= new Map()).set(index, binding);
  return -index - 2;
}
