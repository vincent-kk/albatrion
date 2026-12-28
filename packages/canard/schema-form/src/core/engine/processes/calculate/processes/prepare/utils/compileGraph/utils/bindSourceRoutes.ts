import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { CompileUnit } from '../../../types/compileUnit';
import {
  KIND_BITS,
  K_ARRAY,
  K_NULL,
  K_OBJECT,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import { LEAF, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

const CONTAINERS = K_OBJECT | K_ARRAY;

/**
 * Record the containers of a template whose source decides which of their children show.
 * @param unit - A template with its fields and selections compiled.
 * @returns The refusal for a mixed route that cannot survive a recursive expansion.
 */
export function bindSourceRoutes(unit: CompileUnit): string | undefined {
  const { graph, compilation, drafts } = unit;
  const { sourceLimits } = compilation;
  if (sourceLimits && graph.keyAddresses?.size) sourceLimits.hasKeyRead = true;
  const count = drafts.length;
  for (let local = 0; local < count; local++) {
    if (graph.kind[local] === LEAF) continue;
    if (sourceLimits) {
      if (graph.kind[local] === VIRTUAL) sourceLimits.hasVirtualGroup = true;
      if (graph.defaults[local] !== undefined) sourceLimits.hasContainerDefault = true;
    }
    const mask = readPossibleKinds(graph, local);
    const isMixed =
      !graph.selections?.has(local) && (mask & CONTAINERS) === CONTAINERS;
    if (!isMixed && (mask & K_NULL) === 0) continue;
    if (isMixed && unit.inRecursiveRegion) return SCHEMA_TYPE_ARRAY;
    if (isMixed && sourceLimits) {
      const template = graph.template[local];
      if (graph.prefix[local]?.length || (template && !template.isUndeclared))
        sourceLimits.hasMixedRows = true;
    }
    compilation.root.graph.hasSourceDependentLayout = true;
    (graph.sourceRoutes ??= new Map()).set(local, { isMixed });
  }
  return undefined;
}

/** The kinds a field accepts, or every kind some declaration of it names. */
function readPossibleKinds(graph: Graph, local: number): number {
  const contributions = graph.selections?.get(local)?.contributions ?? [];
  return contributions
    .flatMap(({ input }) => input.kinds?.names ?? [])
    .reduce((mask, kind) => mask | KIND_BITS[kind], graph.accept[local]);
}
