import { directorySlotIndex } from './directorySlotIndex';
import type { DirectoryNode, DirectorySlot } from './DirectorySlot';

/**
 * Follow one digit in a packed bitmap node.
 * @param node - Nonempty node at the current level
 * @param hash - Unsigned hash of the requested exact key
 * @param shift - Five times the node level, at most 30
 * @returns Its slot or absence for an unoccupied digit
 */
export function readDirectorySlot<Value>(
  node: DirectoryNode<Value>, hash: number, shift: number,
): DirectorySlot<Value> | undefined {
  const bit = 1 << ((hash >>> shift) & 31);
  return (node.mask & bit) ? node.slots[directorySlotIndex(node.mask, bit)] : undefined;
}
