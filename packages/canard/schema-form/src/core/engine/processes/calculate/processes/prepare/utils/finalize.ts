import type { Graph } from '../../../structures/graph/types/graph';
import { collectTemplates } from './finalize/utils/collectTemplates';
import { bindReaders } from './finalize/utils/bindReaders';
import { listLayoutChoices } from './finalize/utils/listLayoutChoices';
import { markProduced } from './finalize/utils/markProduced';
import { rankConditions } from './finalize/utils/rankConditions';
import { refuseCellReach } from './finalize/utils/refuseCellReach';

/**
 * Complete a compiled form and every template it reaches: which containers are produced (read by an expression, or
 * inside one), the readers of each occurrence, and the order in which conditions and selections are decided. Values are
 * not ordered: a formula reads what the wave started with, so a cycle of formulas needs no rank.
 * @param root - The form's graph, whose reads, kinds, parents, gates and templates are compiled.
 * @throws RankingRefusal `position-feeds-items` when an item template depends on a position cell.
 */
export function finalize(root: Graph): void {
  const graphs = collectTemplates(root);
  markProduced(graphs);
  for (const graph of graphs) bindReaders(graph);
  for (const graph of graphs) {
    rankConditions(graph);
    refuseCellReach(graph);
    graph.layoutChoices = listLayoutChoices(graph);
  }
}
