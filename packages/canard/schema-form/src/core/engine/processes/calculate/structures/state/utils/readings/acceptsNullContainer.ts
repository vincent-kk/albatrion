import { K_NULL } from '../../../contract/utils/kinds/kindBits';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { Graph } from '../../../graph/types/graph';

/**
 * Tell whether a branch can close its layout over a null source (MODEL 110).
 * @param graph - The compiled template.
 * @param local - The field coordinate in the template.
 * @returns Whether the field is a branch that accepts null.
 */
export function acceptsNullContainer(graph: Graph, local: number): boolean {
  return (graph.kind[local] === ARRAY || graph.kind[local] === OBJECT) && (graph.accept[local] & K_NULL) !== 0;
}
