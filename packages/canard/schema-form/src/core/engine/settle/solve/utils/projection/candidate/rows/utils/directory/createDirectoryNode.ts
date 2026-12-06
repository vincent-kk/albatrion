import type { DirectoryNode, DirectorySlot } from './DirectorySlot';

/**
 * Create a new owned node with one packed slot for every occupied digit.
 * @param owner - Current editor's mutation capability
 * @param mask - Occupied digits in this node
 * @param slots - Fresh packed layout in digit order
 * @returns A mutable node reachable by its owner
 */
export function createDirectoryNode<Value>(
  owner: object, mask: number, slots: DirectorySlot<Value>[],
): DirectoryNode<Value> {
  return { owner, mask, slots };
}
