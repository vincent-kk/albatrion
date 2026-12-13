// Frozen from 5d8267fd8 for the independent Solve oracle.
import { JSONPointer, resolvePointer } from '@/schema-form/helpers/jsonPointer';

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
  if (!includeExact && pointer.length === 0) return;
  let ancestor = includeExact
    ? pointer
    : resolvePointer(pointer, JSONPointer.Parent);
  for (;;) {
    const readers = buckets.get(ancestor);
    if (readers) for (const reader of readers) listener(reader);
    if (ancestor.length === 0) return;
    ancestor = resolvePointer(ancestor, JSONPointer.Parent);
  }
}
