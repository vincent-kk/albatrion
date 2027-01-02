import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { type Place, listPlacesBelow } from '../../listPlacesBelow';
import { mayTrim } from '../../mayTrim';
import { readTwinCoordinates } from './readTwinCoordinates';

/**
 * List the containers whose output the position cells of a graph read: those an address ends at, and a list that can trim
 * the row an address ends at.
 * @param graph - A graph with bound options; the addresses of cells that end at such a row gain `isTrimmable`.
 * @returns The containers, as the graph and coordinate that declare each.
 */
export function markTrimmedPositions(graph: Graph): Place[] {
  const read: Place[] = [];
  graph.position.forEach((address, cell) => {
    if (!address || address.isRowQuestion) return;
    let places: Place[] = readTwinCoordinates(graph, address.start).map((id) => [graph, id]);
    let holders: Place[] = [];
    for (const step of address.path) {
      holders = places;
      places = listPlacesBelow(places, step);
    }
    read.push(...places.filter(([{ kind }, id]) => kind[id] !== LEAF));
    const trimmed = typeof address.path.at(-1) === 'number' ? holders.filter(mayTrim) : [];
    if (trimmed.length === 0) return;
    graph.position[cell] = { ...address, isTrimmable: true };
    read.push(...trimmed);
  });
  return read;
}
