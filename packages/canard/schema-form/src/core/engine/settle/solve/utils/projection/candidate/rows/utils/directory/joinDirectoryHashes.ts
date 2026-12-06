import { createDirectoryNode } from './createDirectoryNode';
import type { DirectoryCollision, DirectoryEntry, DirectoryNode } from './DirectorySlot';

/**
 * Build the shared hash path until the two leaf hashes reach distinct digits.
 * @param left - Existing entry or collision list for one hash
 * @param right - New entry for a different hash
 * @param owner - Current editor
 * @param shift - Next level's bit offset; the differing digit is at most 30
 * @returns Exactly the newly required canonical child nodes
 */
export function joinDirectoryHashes<Value>(
  left: DirectoryEntry<Value> | DirectoryCollision<Value>,
  right: DirectoryEntry<Value>,
  owner: object,
  shift: number,
): DirectoryNode<Value> {
  const leftDigit = (left.hash >>> shift) & 31;
  const rightDigit = (right.hash >>> shift) & 31;
  const mask = (1 << leftDigit) | (1 << rightDigit);
  if (leftDigit === rightDigit)
    return createDirectoryNode(owner, mask, [joinDirectoryHashes(left, right, owner, shift + 5)]);
  return createDirectoryNode(owner, mask, leftDigit < rightDigit ? [left, right] : [right, left]);
}
