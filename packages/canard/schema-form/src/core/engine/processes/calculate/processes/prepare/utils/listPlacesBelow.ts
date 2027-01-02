import { ARRAY } from '../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../structures/graph/types/graph';
import { readTwinCoordinates } from './finalize/utils/readTwinCoordinates';

/** A declared place: a graph and a coordinate in it. */
export type Place = readonly [graph: Graph, id: number];

/**
 * List what the declarations of an address offer one step below. Declarations that share an address share what lies
 * below it, so each place is listed once; listed once per declaration above, their number would double with every level.
 * @param places - The declarations of the address.
 * @param step - The step: a position or a name.
 * @returns The declarations of the address below.
 */
export function listPlacesBelow(
  places: readonly Place[],
  step: string | number,
): Place[] {
  const found = new Map<Graph, Set<number>>();
  const add = (graph: Graph, ids: readonly number[]) => {
    const known = found.get(graph) ?? new Set();
    found.set(graph, known);
    for (const id of ids) known.add(id);
  };
  for (const [owner, local] of places) {
    const region = owner.propertyRegions?.get(local);
    const graph = region ?? owner;
    const id = region ? 0 : local;
    if (typeof step === 'number' && graph.kind[id] === ARRAY) {
      const template = graph.prefix[id]?.[step] ?? graph.template[id];
      if (template) add(template, readTwinCoordinates(template, 0));
    } else add(graph, graph.childByKey[id]?.get(String(step)) ?? []);
  }
  return [...found].flatMap(([graph, ids]) =>
    [...ids].map((id): Place => [graph, id]),
  );
}
