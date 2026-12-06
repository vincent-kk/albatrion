import { copyDirectoryNode } from './copyDirectoryNode';
import type { DirectoryNode, DirectorySlot } from './DirectorySlot';

/**
 * Edit a packed slot, copying both node and slots once when the owner differs.
 * @param node - Current bitmap node
 * @param owner - Current editor's capability
 * @param index - Packed slot rank
 * @param bit - Digit bit resolved by the caller
 * @param slot - Replacement or absence on deletion
 * @returns The edited node or absence after removing its last slot
 */
export function replaceDirectorySlot<Value>(
  node: DirectoryNode<Value>, owner: object, index: number, bit: number,
  slot: DirectorySlot<Value> | undefined,
): DirectoryNode<Value> | undefined {
  if (!slot && node.slots.length === 1) return undefined;
  const edited = node.owner === owner ? node : copyDirectoryNode(node, owner);
  if (!slot) {
    edited.slots.splice(index, 1);
    edited.mask &= ~bit;
  } else if (edited.mask & bit) edited.slots[index] = slot;
  else {
    edited.slots.splice(index, 0, slot);
    edited.mask |= bit;
  }
  return edited;
}
