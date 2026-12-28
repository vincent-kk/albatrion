import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';

/** A named child has no tuple position. */
const NO_POSITION = 0;

/**
 * Read the one place that holds a field: its parent, or for the root of a template what repeats the template.
 * @param uses - The places of every template.
 * @param graph - The graph of the field.
 * @param local - The field.
 * @returns Undefined for the root of the form and of a template whose ranks depend on the place.
 */
export function readUse(
  uses: ReadonlyMap<Graph, readonly TemplateUse[]>,
  graph: Graph,
  local: number,
): TemplateUse | undefined {
  const parent = graph.parent[local];
  if (parent >= 0) return { graph, local: parent, position: NO_POSITION };
  return graph.isRankedByPlace ? undefined : uses.get(graph)?.[0];
}
