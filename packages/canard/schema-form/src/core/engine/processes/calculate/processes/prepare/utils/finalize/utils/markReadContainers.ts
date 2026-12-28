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
  const mark = (id: number) => {
    if (id < 0 || id >= graph.count) return;
    for (const twin of readTwinCoordinates(graph, id)) read[twin] = true;
  };
  for (const reads of graph.reads) for (const id of reads) mark(id);
  for (const row of graph.template)
    for (const id of row?.externals ?? []) mark(id);
  for (const prefix of graph.prefix)
    for (const row of prefix ?? [])
      for (const id of row.externals) mark(id);
  for (const region of graph.propertyRegions?.values() ?? [])
    for (const id of region.externals) mark(id);
  return read;
}
