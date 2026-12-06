import { createDirectoryNode } from './createDirectoryNode';
import { directorySlotIndex } from './directorySlotIndex';
import type { DirectoryChange, DirectoryNode, DirectorySlot } from './DirectorySlot';
import { replaceDirectorySlot } from './replaceDirectorySlot';
import { writeDirectoryLeaf } from './writeDirectoryLeaf';

/** @param node - Edited child. @returns A lone leaf lifted out of its child node, or that child unchanged. */
function liftDirectoryLeaf<Value>(node: DirectoryNode<Value> | undefined): DirectorySlot<Value> | undefined {
  if (node?.slots.length !== 1) return node;
  const [only] = node.slots;
  return 'mask' in only ? node : only;
}

/**
 * Apply one exact-key write while preserving the canonical bitmap shape.
 * @param node - Root or child at the current level
 * @param change - Immutable write input, owner and exact key-count delta
 * @param shift - Five times the current level
 * @returns An owned or shared node; the root is absent only when empty
 */
export function writeDirectoryNode<Value>(
  node: DirectoryNode<Value> | undefined, change: DirectoryChange<Value>, shift: number,
): DirectoryNode<Value> | undefined {
  const bit = 1 << ((change.hash >>> shift) & 31);
  const index = node ? directorySlotIndex(node.mask, bit) : 0;
  const prior = node && (node.mask & bit) ? node.slots[index] : undefined;
  const next = prior && 'mask' in prior
    ? liftDirectoryLeaf(writeDirectoryNode(prior, change, shift + 5))
    : writeDirectoryLeaf(prior, change, shift);
  if (next === prior) return node;
  if (!node) return next && createDirectoryNode(change.owner, bit, [next]);
  return replaceDirectorySlot(node, change.owner, index, bit, next);
}
