import { hashDirectoryKey } from '../../utils/directory/hashDirectoryKey';

/**
 * Derive canonical node and slot totals solely from the exact key set.
 * @param keys - Exact keys, each appearing once
 * @returns The distinct hash count, prefix node count and packed slot count
 */
export function countExpectedDirectoryNodes(keys: readonly string[]) {
  const hashes = [...new Set(keys.map(hashDirectoryKey))];
  let nodes = Number(hashes.length > 0);
  for (let bits = 5; bits <= 30; bits += 5) {
    const counts = new Map<number, number>();
    for (const hash of hashes) {
      const prefix = hash & (2 ** bits - 1);
      const count = counts.get(prefix) ?? 0;
      if (count === 1) nodes++;
      counts.set(prefix, count + 1);
    }
  }
  return { distinct: hashes.length, nodes, slots: hashes.length ? hashes.length + nodes - 1 : 0 };
}
