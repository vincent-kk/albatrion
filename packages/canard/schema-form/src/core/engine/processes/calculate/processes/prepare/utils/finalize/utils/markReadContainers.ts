import { readTwinCoordinates } from './readTwinCoordinates';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Mark each local field read in this graph or through an immediately nested template.
 * Each intervening template forwards deeper external reads. Negative placeholders have
 * no static supplier in this graph.
 * @param graph - The parent with all arguments bound.
 * @returns Possible sources whose container outputs must be available to current readers.
 */
export function markReadContainers(graph: Graph): boolean[] {
  const read = new Array<boolean>(graph.count).fill(false);
  for (const reads of graph.reads) for (const id of reads) markTwins(graph, id, read);
  // Most fields have no template, so none makes an empty list to walk.
  for (const row of graph.template)
    if (row) for (const id of row.externals) markTwins(graph, id, read);
  for (const prefix of graph.prefix)
    if (prefix)
      for (const row of prefix)
        for (const id of row.externals) markTwins(graph, id, read);
  if (graph.propertyRegions)
    for (const region of graph.propertyRegions.values())
      for (const id of region.externals) markTwins(graph, id, read);
  return read;
}
/** Mark every declaration at the address of a field; an occurrence outside the graph has none here. */
function markTwins(graph: Graph, id: number, read: boolean[]): void {
  if (id < 0 || id >= graph.count) return;
  for (const twin of readTwinCoordinates(graph, id)) read[twin] = true;
}
