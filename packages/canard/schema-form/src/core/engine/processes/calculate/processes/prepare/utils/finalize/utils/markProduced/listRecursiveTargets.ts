import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { Place } from '../../../listPlacesBelow';
import { readTwinCoordinates } from '../readTwinCoordinates';

/** List what the arguments of a graph read across a recursion, at every place their climb can end at. */
export function listRecursiveTargets(graph: Graph): Place[] {
  const reads = [...(graph.recursiveReads?.values() ?? [])];
  return reads.flatMap(({ targetsByOrigin }) =>
    [...targetsByOrigin].flatMap(([owner, targets]) =>
      [...targets.values()].flatMap((target) =>
        readTwinCoordinates(owner, target).map((id): Place => [owner, id]),
      ),
    ),
  );
}
