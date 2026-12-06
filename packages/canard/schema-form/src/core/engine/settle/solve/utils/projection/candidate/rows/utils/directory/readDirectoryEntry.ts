import type { DirectoryEntry, DirectoryNode } from './DirectorySlot';
import { findDirectoryKeyPosition } from './findDirectoryKeyPosition';
import { hashDirectoryKey } from './hashDirectoryKey';
import { readDirectorySlot } from './readDirectorySlot';

/**
 * Resolve one exact key through at most seven bitmap nodes.
 * @param root - Sealed or edited root, absent when empty
 * @param key - UTF-16 key to query
 * @returns The immutable matching entry, or undefined on an exact miss
 */
export function readDirectoryEntry<Value>(
  root: DirectoryNode<Value> | undefined, key: string,
): DirectoryEntry<Value> | undefined {
  const hash = hashDirectoryKey(key);
  for (let node = root, shift = 0; node; shift += 5) {
    const slot = readDirectorySlot(node, hash, shift);
    if (!slot) return undefined;
    if ('mask' in slot) { node = slot; continue; }
    if (slot.hash !== hash) return undefined;
    const entry = 'entries' in slot ? slot.entries[findDirectoryKeyPosition(slot.entries, key)] : slot;
    return entry?.key === key ? entry : undefined;
  }
  return undefined;
}
