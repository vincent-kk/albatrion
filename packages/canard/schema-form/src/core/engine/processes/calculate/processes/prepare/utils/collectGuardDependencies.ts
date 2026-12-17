import type { Graph } from '../../../structures/graph/types/graph';
import type { BoundGate } from '../../../structures/graph/types/selection';
import { collectGateChain } from './collectGateChain';
import { readTwinCoordinates } from './finalize/utils/readTwinCoordinates';

/**
 * Add the guard's source and admission prerequisites (MODEL 156, 212).
 * @param graph - The rule's compiled template.
 * @param gate - A bound condition and its host.
 * @param dependencies - Ranking inputs to which prerequisite occurrences are appended.
 */
export function collectGuardDependencies(graph: Graph, gate: BoundGate, dependencies: number[]): void {
  if (gate.reads.includes(-1)) dependencies.push(...collectGateChain(graph, gate.host));
  if (!gate.storedHost) return;
  const pending = readTwinCoordinates(graph, gate.host).flatMap((host) => graph.children[host]);
  while (pending.length) {
    const child = pending.pop()!;
    pending.push(...graph.children[child]);
    const selection = graph.selections?.get(child);
    if (!selection || selection.occurrence < 0 || selection.twins[0] !== child) continue;
    if (!selection.contributions.some(({ input, gates }) => input.kinds && gates.length === 0))
      dependencies.push(selection.occurrence);
  }
}
