import type { Graph } from '../../../structures/graph/types/graph';

/**
 * List graphs and every item, prefix and property template below them, each once.
 * @param roots - The graphs to begin with; from the form's graph alone, an enclosing template comes first.
 * @returns The graphs; a recursive declaration reaches its own template again and adds nothing.
 */
export function collectTemplates(roots: Iterable<Graph>): Graph[] {
  const graphs = new Set(roots);
  for (const graph of graphs) {
    for (const template of graph.template) if (template) graphs.add(template);
    for (const prefix of graph.prefix)
      for (const template of prefix ?? []) graphs.add(template);
    for (const region of graph.propertyRegions?.values() ?? [])
      graphs.add(region);
  }
  return [...graphs];
}
