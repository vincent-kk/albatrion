import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import {
  CONTAINER_KIND_MASK,
  TYPE_MASK,
  foldAllowedTypes,
} from './foldAllowedTypes';

/**
 * Cut the kinds of a declaration down to what one node of its address can be. An address has a node for each container that its
 * declarations write or give (`layContainers`) and one for the values without children, so a list of types that names a container
 * beside other types counts in each node with the types of that node alone.
 * @param kinds - The kinds of a declaration that stands in the node.
 * @param nodeKinds - The kinds of the node itself; absent for one that no declaration types.
 * @returns The kinds that count in the node, none of them for the other container. One type alone that contradicts a node without
 *   children stays, because it is the conflict that the node reports.
 */
export function cutToNode<Kind extends keyof typeof TYPE_MASK>(
  kinds: readonly Kind[],
  nodeKinds: readonly (keyof typeof TYPE_MASK)[] | undefined,
): readonly Kind[] {
  const mask = foldAllowedTypes(kinds);
  if (!nodeKinds || (mask & CONTAINER_KIND_MASK) === 0) return kinds;
  const node = foldAllowedTypes(nodeKinds);
  const isAlone = (mask & (mask - 1)) === 0;
  if (isAlone && (node & CONTAINER_KIND_MASK) === 0) return kinds;
  return kinds.filter(
    (kind) => kind === SCHEMA_TYPE_NULL || (TYPE_MASK[kind] & node) !== 0,
  );
}
