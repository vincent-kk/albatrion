import {
  ARRAY,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { isField } from '../../../../../structures/graph/utils/isField';

/**
 * List the coordinates where two instances of a template can show different layouts: fields a condition, a selection or
 * their parent's data decides, selections, inner arrays and properties that open a recursion. Every other field is live
 * exactly while its parent is.
 * @param graph - A compiled template.
 * @returns The coordinates in template order.
 */
export function listLayoutChoices(graph: Graph): number[] {
  const isChoice = (local: number): boolean =>
    graph.kind[local] === SELECTION ||
    (isField(graph.kind[local]) &&
      (graph.kind[local] === ARRAY ||
        graph.ownGate[local] >= 0 ||
        graph.selections?.has(local) === true ||
        graph.propertyRegions?.has(local) === true ||
        graph.nullableContainers?.has(graph.parent[local]) === true));
  return Array.from({ length: graph.count }, (_, local) => local).filter(
    isChoice,
  );
}
