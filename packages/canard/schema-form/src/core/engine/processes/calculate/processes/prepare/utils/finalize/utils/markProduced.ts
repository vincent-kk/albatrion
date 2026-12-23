import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { markReadContainers } from './markReadContainers';
import { markTrimmedPositions } from './markTrimmedPositions';

/**
 * Mark the containers whose output is kept while the form settles: a container some expression reads, an
 * array that trims its output and is read by position, and every container inside them. A template's root is produced as soon as one of the arrays or properties it serves is.
 * @param graphs - Every graph of the form; each gains `produced`.
 */
export function markProduced(graphs: readonly Graph[]): void {
  const open: [graph: Graph, id: number][] = [];
  for (const graph of graphs) {
    const read = markReadContainers(graph);
    graph.produced = new Array<boolean>(graph.count).fill(false);
    for (let id = 0; id < graph.count; id++)
      if (read[id]) open.push([graph, id]);
    open.push(...markTrimmedPositions(graph));
  }
  for (let next = open.pop(); next; next = open.pop()) {
    const [graph, id] = next;
    if (graph.produced[id] || !isContainer(graph.kind[id])) continue;
    graph.produced[id] = true;
    for (const child of graph.children[id]) open.push([graph, child]);
    for (const template of listInner(graph, id)) open.push([template, 0]);
  }
}
/** Tell a field with children. */
function isContainer(kind: number): boolean {
  return kind === OBJECT || kind === ARRAY;
}
/** List the templates instantiated below one field. */
function listInner(graph: Graph, id: number): Graph[] {
  const templates = [graph.template[id], graph.propertyRegions?.get(id)];
  return [...templates, ...(graph.prefix[id] ?? [])].filter(
    (template): template is Graph => !!template,
  );
}
