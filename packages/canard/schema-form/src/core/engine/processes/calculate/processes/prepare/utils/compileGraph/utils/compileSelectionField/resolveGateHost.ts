import type { Graph } from '../../../../../../structures/graph/types/graph';

/**
 * Resolve a condition's host from its target. A condition around a template is an answer of the place, so every other one
 * has its host in the graph of its target.
 * @param graph - The graph of the target.
 * @param field - The target.
 * @param steps - The number of parent steps to the host.
 * @returns The host, or -1 beyond the root of the graph.
 */
export function resolveGateHost(
  { parent }: Graph,
  field: number,
  steps: number,
): number {
  let host = field;
  for (let index = 0; index < steps && host >= 0; index++) host = parent[host];
  return host;
}
