import type { Graph } from '../../../structures/graph/types/graph';
import { collectTemplates } from './collectTemplates';
import { bindReaders } from './finalize/utils/bindReaders';
import { bindUnindexedLayout } from './finalize/utils/bindUnindexedLayout';
import { listLayoutChoices } from './finalize/utils/listLayoutChoices';
import { markProduced } from './finalize/utils/markProduced';
import { rankConditions } from './finalize/utils/rankConditions';
import { refuseCellReach } from './refuseCellReach';

/**
 * Complete a compiled form and every template it reaches: which containers are produced (read by an expression, or
 * inside one), the readers of each occurrence, and the order in which conditions and selections are decided. Values are
 * not ordered: a formula reads what the wave started with, so a cycle of formulas needs no rank.
 * @param root - The form's graph, whose reads, kinds, parents, gates and templates are compiled.
 * @throws RankingRefusal `position-feeds-items` when an item template depends on a position cell.
 */
export function finalize(root: Graph): void {
  const graphs = collectTemplates(root);
  for (const graph of graphs) bindUnindexedLayout(graph);
  markProduced(graphs);
  for (const graph of graphs) bindReaders(graph);
  for (const graph of graphs) {
    rankConditions(graph);
    refuseCellReach(graph);
    graph.layoutChoices = listLayoutChoices(graph);
  }
}
