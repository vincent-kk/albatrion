import {
  KIND_BITS,
  K_NULL,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Record the objects and lists of a template that can hold null, which shows none of their children.
 * @param unit - A template with its fields and selections compiled; its graph gains `nullableContainers`.
 */
export function bindNullableContainers({ graph, drafts }: CompileUnit): void {
  for (let local = 0, count = drafts.length; local < count; local++)
    if (
      graph.kind[local] !== LEAF &&
      (readPossibleKinds(graph, local) & K_NULL) !== 0
    )
      (graph.nullableContainers ??= new Set()).add(local);
}

/** The kinds a field accepts, or every kind some declaration of it names. */
function readPossibleKinds(graph: Graph, local: number): number {
  const contributions = graph.selections?.get(local)?.contributions ?? [];
  return contributions
    .flatMap(({ input }) => input.kinds?.names ?? [])
    .reduce((mask, kind) => mask | KIND_BITS[kind], graph.accept[local]);
}
