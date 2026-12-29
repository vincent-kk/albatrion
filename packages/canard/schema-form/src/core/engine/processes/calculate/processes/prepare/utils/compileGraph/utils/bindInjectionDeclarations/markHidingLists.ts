import type { Graph } from '../../../../../../structures/graph/types/graph';
import { readTwinCoordinates } from '../../../finalize/utils/readTwinCoordinates';
import { mayTrim } from '../../../mayTrim';

/**
 * Mark the lists of a template whose left out end can hide a row that a handler watches. What lies in such a row shows
 * no value either way, so only a handler of the row itself counts.
 * @param graph - A template whose handlers and options are bound; gains `hidingLists`.
 */
export function markHidingLists(graph: Graph): void {
  for (let id = 0; id < graph.count; id++)
    if (mayTrim([graph, id]) && listRows(graph, id).some(hasRowHandler))
      (graph.hidingLists ??= new Set()).add(id);
}

/** List the templates a list has for its rows. */
const listRows = (graph: Graph, id: number): readonly Graph[] => [
  ...(graph.prefix[id] ?? []),
  graph.template[id]!,
];

/** Tell whether a handler watches the row itself, at any type it can have. */
const hasRowHandler = (row: Graph): boolean =>
  readTwinCoordinates(row, 0).some((id) => row.injectionRules?.has(id));
