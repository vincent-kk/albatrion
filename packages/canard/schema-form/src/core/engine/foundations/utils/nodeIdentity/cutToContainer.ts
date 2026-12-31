import {
  CONTAINER_KIND_MASK,
  TYPE_MASK,
  foldAllowedTypes,
} from './foldAllowedTypes';

/**
 * Cut some kinds down to what one node of an address can be. An address has a node for each container that its declarations write or give
 * (`listContainers`), so a declaration that gives both, or writes the children of one beside the type of the other, counts in each node
 * without the other container.
 * @param kinds - The kinds of a declaration that stands in the node.
 * @param nodeKinds - The kinds of the node itself; absent for one that no declaration types.
 * @returns The same kinds where the node is no container, or both, or nothing is cut.
 */
export function cutToContainer<Kind extends keyof typeof TYPE_MASK>(
  kinds: readonly Kind[],
  nodeKinds: readonly (keyof typeof TYPE_MASK)[] | undefined,
): readonly Kind[] {
  const held = nodeKinds ? foldAllowedTypes(nodeKinds) & CONTAINER_KIND_MASK : 0;
  const other = CONTAINER_KIND_MASK & ~held;
  if (held === 0 || (foldAllowedTypes(kinds) & other) === 0) return kinds;
  return kinds.filter((kind) => (TYPE_MASK[kind] & other) === 0);
}
