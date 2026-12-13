// Frozen from 5d8267fd8 for the independent Solve oracle.
/**
 * Insert one reader into the bucket of an exact consumed fact.
 * @param buckets - Read index under construction
 * @param key - Pointer or prerequisite key designating one fact
 * @param reader - Ordinal in the unpermuted occurrence list
 */
export function appendReader(
  buckets: Map<string, number[]>,
  key: string,
  reader: number,
): void {
  const readers = buckets.get(key);
  if (readers) readers.push(reader);
  else buckets.set(key, [reader]);
}
