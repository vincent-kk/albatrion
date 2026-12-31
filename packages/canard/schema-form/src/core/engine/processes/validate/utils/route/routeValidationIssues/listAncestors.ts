import type { FieldNodeRecord } from '../../../../../structures/record';

/** List every node above some nodes. */
export const listAncestors = <Self extends FieldNodeRecord<Self>>(
  nodes: readonly Self[],
): ReadonlySet<Self> => {
  const ancestors = new Set<Self>();
  for (const { __parent__: parent } of nodes)
    for (let node = parent; node && !ancestors.has(node); node = node.__parent__)
      ancestors.add(node);
  return ancestors;
};
