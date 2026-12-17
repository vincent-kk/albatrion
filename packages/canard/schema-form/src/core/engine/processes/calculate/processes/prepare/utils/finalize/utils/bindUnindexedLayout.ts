import type { Graph } from '../../../../../structures/graph/types/graph';
import { bindWaitingGates } from '../../bindWaitingGates';

/**
 * Index appearance work when the raw input compiler supplied only the rule columns.
 * @param graph - The template at the start of finalization.
 * @param isRoot - Whether this call starts the entire layout's finalization.
 */
export function bindUnindexedLayout(graph: Graph, isRoot: boolean): void {
  if (graph.defaultFields !== undefined) return;
  if (isRoot) bindWaitingGates(graph);
  let fields: Set<number> | null = null;
  for (let id = 0; id < graph.count; id++)
    if (graph.defaults[id] !== undefined || graph.groupDefault[id] !== null)
      (fields ??= new Set()).add(id);
  graph.defaultFields = fields;
}
