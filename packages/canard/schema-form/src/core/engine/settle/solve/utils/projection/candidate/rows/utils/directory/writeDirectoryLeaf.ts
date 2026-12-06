import type { DirectoryChange, DirectoryCollision, DirectoryEntry, DirectorySlot } from './DirectorySlot';
import { joinDirectoryHashes } from './joinDirectoryHashes';
import { writeDirectoryCollision } from './writeDirectoryCollision';

/**
 * Apply a write to one occupied leaf or unoccupied digit.
 * @param leaf - Prior entry or collision list, if present
 * @param change - Current write with the exact size delta to set
 * @param shift - Current level's bit offset
 * @returns Replacement, absence, or a new child when two hashes must diverge
 */
export function writeDirectoryLeaf<Value>(
  leaf: DirectoryEntry<Value> | DirectoryCollision<Value> | undefined,
  change: DirectoryChange<Value>,
  shift: number,
): DirectorySlot<Value> | undefined {
  const { hash, key, value, owner } = change;
  if (!leaf || leaf.hash !== hash) {
    if (value === undefined) return leaf;
    const entry = { hash, key, value };
    change.sizeDelta = 1;
    return leaf ? joinDirectoryHashes(leaf, entry, owner, shift + 5) : entry;
  }
  if ('entries' in leaf) return writeDirectoryCollision(leaf, change);
  if (leaf.key === key) {
    if (value === undefined) { change.sizeDelta = -1; return undefined; }
    return Object.is(leaf.value, value) ? leaf : { hash, key, value };
  }
  if (value === undefined) return leaf;
  const entry = { hash, key, value };
  change.sizeDelta = 1;
  return { hash, entries: key < leaf.key ? [entry, leaf] : [leaf, entry] };
}
