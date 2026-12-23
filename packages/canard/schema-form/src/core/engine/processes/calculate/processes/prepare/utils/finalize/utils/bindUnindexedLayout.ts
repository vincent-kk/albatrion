import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Index the fields that can take a default when the raw input compiler supplied only the rule columns.
 * @param graph - A template being finalized.
 */
export function bindUnindexedLayout(graph: Graph): void {
  if (graph.defaultFields !== undefined) return;
  let fields: Set<number> | null = null;
  for (let id = 0; id < graph.count; id++)
    if (graph.defaults[id] !== undefined || graph.groupDefault[id] !== null)
      (fields ??= new Set()).add(id);
  graph.defaultFields = fields;
}
