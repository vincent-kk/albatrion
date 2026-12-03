/**
 * Visit readers on the chain from a pointer toward the document root.
 * @param buckets - Readers keyed by exact canonical pointer
 * @param pointer - Canonical writer target
 * @param includeExact - Whether to visit readers at the writer target itself
 * @param listener - Receives every matching reader ordinal
 */
export function visitAncestorReaders(
  buckets: ReadonlyMap<string, readonly number[]>,
  pointer: string,
  includeExact: boolean,
  listener: (reader: number) => void,
): void {
  if (buckets.size === 0) return;
  let end = includeExact ? pointer.length : pointer.lastIndexOf('/');
  while (end >= 0) {
    const readers = buckets.get(pointer.slice(0, end));
    if (readers) for (const reader of readers) listener(reader);
    end = end === 0 ? -1 : pointer.lastIndexOf('/', end - 1);
  }
}
