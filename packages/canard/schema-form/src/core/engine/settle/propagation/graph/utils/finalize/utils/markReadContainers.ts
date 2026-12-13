import { readTwinCoordinates } from './readTwinCoordinates';
import type { Graph } from '../../../../types/graph';

/**
 * The occurrences of `graph` that something reads: a read of the graph's own expressions, or an external read of one of its
 * item or prefix templates (MODEL 212, "Order of evaluation and loops": `b` reads `a` when `a` can affect anything `b`
 * reads). `finalize` closes the result downwards into produced containers.
 * @param graph - A graph whose reads and templates are compiled.
 * @returns Per occurrence of `graph`, whether a read of `graph` or of a template reaches it.
 */
export function markReadContainers(graph: Graph): boolean[] {
  const read = new Array<boolean>(graph.count).fill(false);
  for (let id = 0; id < graph.count; id++)
    for (const r of graph.reads[id]) if (r < graph.count && r !== graph.boundGates?.get(id)?.rawTarget)
      for (const twin of readTwinCoordinates(graph, r)) read[twin] = true;
  for (const T of graph.template)
    if (T !== null)
      for (const e of T.externals) if (e < graph.count) for (const twin of readTwinCoordinates(graph, e)) read[twin] = true;
  for (const pre of graph.prefix)
    for (const T of pre ?? [])
      for (const e of T.externals) if (e < graph.count) for (const twin of readTwinCoordinates(graph, e)) read[twin] = true;
  return read;
}
