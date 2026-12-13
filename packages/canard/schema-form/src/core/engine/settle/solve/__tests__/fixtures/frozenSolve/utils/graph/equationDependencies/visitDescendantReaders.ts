// Frozen from 5d8267fd8 for the independent Solve oracle.
import { appendFormattedSegment } from '@/schema-form/helpers/jsonPointer';

/**
 * Visit readers in the contiguous address interval of a writer's strict descendants.
 * @param buckets - Readers keyed by exact canonical pointer
 * @param pointers - These bucket keys, sorted by code unit
 * @param pointer - Canonical writer target
 * @param listener - Receives every matching reader ordinal
 */
export function visitDescendantReaders(
  buckets: ReadonlyMap<string, readonly number[]>,
  pointers: readonly string[],
  pointer: string,
  listener: (reader: number) => void,
): void {
  if (pointers.length === 0) return;
  const prefix = appendFormattedSegment(pointer, '');
  let low = 0;
  let high = pointers.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (pointers[middle] < prefix) low = middle + 1;
    else high = middle;
  }
  for (let index = low; index < pointers.length; index++) {
    const address = pointers[index];
    if (!address.startsWith(prefix)) break;
    const readers = buckets.get(address);
    if (readers) for (const reader of readers) listener(reader);
  }
}
