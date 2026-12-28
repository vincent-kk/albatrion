import type { Graph } from '../../../../../../structures/graph/types/graph';

/** One place that repeats a template: an array, or a property that opens a recursive region. */
export interface TemplateUse {
  /** The graph of the array or the property. */
  readonly graph: Graph;
  /** Its coordinate there. */
  readonly local: number;
  /** The tuple position, or the number of positions for the repeated item; undefined for a region. */
  readonly position?: number;
}

/**
 * List the places of every template of a form. A template with several can stand at any depth, so what lies above it is
 * known only when it is installed.
 * @param graphs - Every graph of the form.
 */
export function listTemplateUses(
  graphs: Iterable<Graph>,
): ReadonlyMap<Graph, readonly TemplateUse[]> {
  const uses = new Map<Graph, TemplateUse[]>();
  const add = (template: Graph | null, use: TemplateUse) => {
    if (!template) return;
    const known = uses.get(template);
    if (known) known.push(use);
    else uses.set(template, [use]);
  };
  for (const graph of graphs)
    for (let local = 0; local < graph.count; local++) {
      const prefix = graph.prefix[local] ?? [];
      prefix.forEach((template, position) =>
        add(template, { graph, local, position }),
      );
      add(graph.template[local], { graph, local, position: prefix.length });
      add(graph.propertyRegions?.get(local) ?? null, { graph, local });
    }
  return uses;
}
