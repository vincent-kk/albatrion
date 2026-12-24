import type { Graph } from '../../../../../../structures/graph/types/graph';
import { placeChild } from '../../../../../../structures/state/utils/readings/placeChild';
import { placeSelectedChild } from '../../../../../../structures/state/utils/readings/placeChild/placeSelectedChild';
import { placeOwnRow } from '../../../../../../structures/state/utils/readings/placeChild/placeOwnRow';

/** Bind how each coordinate places its output: directly, or through the layout its selection shows. */
export function bindPlacements(graph: Graph): void {
  graph.placeChild = Array.from({ length: graph.count }, (_, local) =>
    graph.isUndeclared
      ? placeOwnRow
      : graph.selections?.has(local)
        ? placeSelectedChild
        : placeChild,
  );
}
