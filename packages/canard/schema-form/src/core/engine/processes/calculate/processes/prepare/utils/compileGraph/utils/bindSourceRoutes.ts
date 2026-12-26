import {
  KIND_BITS,
  K_ARRAY,
  K_NULL,
  K_OBJECT,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

const CONTAINERS = K_OBJECT | K_ARRAY;

/**
 * Record the containers of a template whose source decides which of their children show.
 * @param root - The form's graph, which notes that its layout follows sources.
 * @param graph - A template with its fields and selections compiled; gains `sourceRoutes`.
 * @param count - The number of fields of the template, which come first in it.
 */
export function bindSourceRoutes(
  root: Graph,
  graph: Graph,
  count: number,
): void {
  for (let local = 0; local < count; local++) {
    if (graph.kind[local] === LEAF) continue;
    const mask = readPossibleKinds(graph, local);
    const isMixed =
      !graph.selections?.has(local) && (mask & CONTAINERS) === CONTAINERS;
    if (!isMixed && (mask & K_NULL) === 0) continue;
    root.hasSourceDependentLayout = true;
    (graph.sourceRoutes ??= new Map()).set(local, { isMixed });
  }
}
/** The kinds a field accepts, or every kind some declaration of it names. */
function readPossibleKinds(graph: Graph, local: number): number {
  const contributions = graph.selections?.get(local)?.contributions ?? [];
  return contributions
    .flatMap(({ input }) => input.kinds?.names ?? [])
    .reduce((mask, kind) => mask | KIND_BITS[kind], graph.accept[local]);
}
