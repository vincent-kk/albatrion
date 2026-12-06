import { createDirectoryNode } from './createDirectoryNode';
import type { DirectoryNode } from './DirectorySlot';

/**
 * Claim a copy of another owner's node without changing it or its slots.
 * @param node - Node reachable from a different editor or sealed version
 * @param owner - Current editor's fresh mutation capability
 * @returns An editable copy sharing unchanged children and immutable entries
 */
export function copyDirectoryNode<Value>(node: DirectoryNode<Value>, owner: object): DirectoryNode<Value> {
  return createDirectoryNode(owner, node.mask, [...node.slots]);
}
