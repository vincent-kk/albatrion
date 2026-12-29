import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { CompileUnit } from '../../../../types/compileUnit';
import type { DeclarationPlace } from '../findStanding';

/**
 * Read where a declaration is noted for what lies below it: by the ways that give children of the container it comes through.
 * @param unit - The unit.
 * @param place - Where the one that asks stands.
 * @param root - The declaration it extends, by its index; -1 for none.
 * @returns The index to ask, which is `root` itself for a declaration of the same field and where every way gives children.
 */
export function readGivingRoot(
  { givingRoots, graph, drafts }: CompileUnit,
  { parent, edge }: DeclarationPlace,
  root: number,
): number {
  const giving = givingRoots.get(root);
  if (!giving) return root;
  let depth = parent < 0 ? 0 : graph.depth[parent] + 1;
  if (depth === giving.depth) return root;
  let { kind } = edge;
  // The container is that of the child on the way down from the declaration.
  for (let field = parent; --depth > giving.depth; field = graph.parent[field])
    kind = drafts[field].edge.kind;
  return giving[kind === EDGE_KIND_PROPERTY ? 'object' : 'array'] ?? root;
}
