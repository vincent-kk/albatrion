import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { Place } from '../../listPlacesBelow';
import { markReadContainers } from './markReadContainers';
import { markTrimmedPositions } from './markTrimmedPositions';
import { readTwinCoordinates } from './readTwinCoordinates';

/**
 * Mark the containers whose output is kept while the form settles: a container some expression reads, an
 * array that trims its output and is read by position, and every container inside them. Every declaration of a template's
 * root is produced as soon as one of the arrays or properties it serves is: any of them may be the one that shows. A
 * recursive property and the coordinate that stands for it in its region are one container.
 * @param graphs - Every graph of the form; each gains `produced`.
 */
export function markProduced(graphs: readonly Graph[]): void {
  const open: Place[] = [];
  for (const graph of graphs) {
    const read = markReadContainers(graph);
    graph.produced = new Array<boolean>(graph.count).fill(false);
    for (let id = 0; id < graph.count; id++)
      if (read[id]) open.push([graph, id]);
    open.push(...markTrimmedPositions(graph), ...listRecursiveTargets(graph));
  }
  const properties = new Map<Graph, Place[]>();
  for (const graph of graphs)
    for (const [id, region] of graph.propertyRegions ?? []) {
      const places = properties.get(region) ?? [];
      places.push([graph, id]);
      properties.set(region, places);
    }
  for (let next = open.pop(); next; next = open.pop()) {
    const [graph, id] = next;
    if (graph.produced[id] || !isContainer(graph.kind[id])) continue;
    graph.produced[id] = true;
    if (id === 0) open.push(...(properties.get(graph) ?? []));
    for (const child of graph.children[id]) open.push([graph, child]);
    for (const template of listInner(graph, id))
      for (const root of readTwinCoordinates(template, 0))
        open.push([template, root]);
  }
}
/** List what the arguments of a graph read across a recursion, at every place their climb can end at. */
function listRecursiveTargets(graph: Graph): Place[] {
  const reads = [...(graph.recursiveReads?.values() ?? [])];
  return reads.flatMap(({ targetsByOrigin }) =>
    [...targetsByOrigin].flatMap(([owner, targets]) =>
      [...targets.values()].flatMap((target) =>
        readTwinCoordinates(owner, target).map((id): Place => [owner, id]),
      ),
    ),
  );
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
