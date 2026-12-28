import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from './listTemplateUses';

/**
 * Read every edge that can bring a declaration to an address.
 * @param facts - The fields of every graph.
 * @param place - The graph and the coordinate of the address.
 */
export function readCandidates(
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  { graph, local }: Pick<TemplateUse, 'graph' | 'local'>,
): readonly EdgeInput[] {
  const { edge, regionEdges } = facts.get(graph)![local];
  return graph.selections?.get(local)?.candidates ?? regionEdges ?? [edge];
}
