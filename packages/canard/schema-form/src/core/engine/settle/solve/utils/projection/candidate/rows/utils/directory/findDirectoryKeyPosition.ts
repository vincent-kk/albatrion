import type { DirectoryEntry } from './DirectorySlot';

/**
 * Find the first entry whose key is at least the query key.
 * @param entries - Colliding entries sorted by exact UTF-16 key
 * @param key - Exact key to locate
 * @returns A candidate for equality, or the insertion index at the end
 */
export function findDirectoryKeyPosition<Value>(entries: readonly DirectoryEntry<Value>[], key: string): number {
  let lower = 0;
  let upper = entries.length;
  while (lower < upper) {
    const middle = (lower + upper) >>> 1;
    if (entries[middle].key < key) lower = middle + 1;
    else upper = middle;
  }
  return lower;
}
