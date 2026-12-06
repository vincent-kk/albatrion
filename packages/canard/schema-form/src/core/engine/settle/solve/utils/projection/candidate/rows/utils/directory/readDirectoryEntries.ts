import type { DirectoryNode } from './DirectorySlot';

/**
 * Visit every installed key and bucket, descending packed slots.
 * @param root - Root of the version to enumerate
 * @returns An iterator over exact entries, with no publication-order guarantee
 */
export function* readDirectoryEntries<Value>(
  root: DirectoryNode<Value> | undefined,
): IterableIterator<readonly [string, Value]> {
  if (!root) return;
  for (const slot of root.slots) {
    if ('mask' in slot) yield* readDirectoryEntries(slot);
    else if ('entries' in slot) {
      for (const entry of slot.entries) yield [entry.key, entry.value];
    } else yield [slot.key, slot.value];
  }
}
