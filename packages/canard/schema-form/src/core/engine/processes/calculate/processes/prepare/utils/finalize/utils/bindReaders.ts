import type { Graph } from '../../../../../structures/graph/types/graph';
import { readTwinCoordinates } from './readTwinCoordinates';

/**
 * List the readers of every occurrence inside one graph. A reader in an enclosed template is registered per instance.
 * @param graph - A graph whose reads are compiled; gains `readers`.
 */
export function bindReaders(graph: Graph): void {
  graph.readers = Array.from({ length: graph.count }, (): number[] => []);
  for (let id = 0; id < graph.count; id++)
    for (const read of graph.reads[id])
      if (read < graph.count)
        for (const twin of readTwinCoordinates(graph, read))
          graph.readers[twin].push(id);
}
