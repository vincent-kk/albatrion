import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * List the form's graph and every item, prefix and property template below it, each once, an enclosing one first.
 * @param root - The form's graph.
 * @returns The graphs; a recursive declaration reaches its own template again and adds nothing.
 */
export function collectTemplates(root: Graph): Graph[] {
  const graphs = new Set([root]);
  for (const graph of graphs) {
    for (const template of graph.template) if (template) graphs.add(template);
    for (const prefix of graph.prefix)
      for (const template of prefix ?? []) graphs.add(template);
    for (const region of graph.propertyRegions?.values() ?? [])
      graphs.add(region);
  }
  return [...graphs];
}
