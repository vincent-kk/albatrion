import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { crossesGatedMember } from './readPositionGateRefusal/crossesGatedMember';
import { hasGate } from './readPositionGateRefusal/hasGate';

/**
 * Identify position readers that would cross a gated container or member on their way to a scalar.
 * @param facts - The whole compiled graph's fields, by graph.
 * @returns The short refusal name when a position cell reads through a gated chain.
 */
export function readPositionGateRefusal(facts: ReadonlyMap<Graph, readonly FieldFacts[]>): string | undefined {
  for (const [graph, fields] of facts)
    for (const address of graph.position)
      if (address && (hasGate(fields[address.array]) || crossesGatedMember(facts, address))) return 'position-gated-chain';
  return undefined;
}
