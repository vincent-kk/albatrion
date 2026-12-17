import { K_ARRAY, K_NULL, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Store the source-dependent route at a compiled container (MODEL 110, 268).
 * @param root - The root whose Solve follows each working route.
 * @param graph - The declaring template.
 * @param local - The container's coordinate.
 */
export function bindSourceRoutes(root: Graph, graph: Graph, local: number): void {
  const mask = graph.accept[local];
  const isMixed = (mask & (K_OBJECT | K_ARRAY)) === (K_OBJECT | K_ARRAY);
  const isNullable = (mask & K_NULL) !== 0;
  root.hasSourceDependentLayout = true;
  const routes: NonNullable<Graph['sourceRoutes']> = graph.sourceRoutes ??= new Map();
  routes.set(local, {
    isMixed,
    admitsChild: (source, kind, position) =>
      (!isNullable || source !== null) && (!isMixed || (kind === ARRAY) === (position >= 0)),
  });
}
