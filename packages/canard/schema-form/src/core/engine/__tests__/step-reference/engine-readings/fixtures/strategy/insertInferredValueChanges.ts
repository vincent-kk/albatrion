/**
 * Place inferred changes for departed nodes at their earlier tree positions.
 * Append changes for surviving and newly observed nodes after those insertions.
 * Direct callbacks keep their original relative order and multiplicity.
 * @param callbacks - Ordered paths notified directly, updated in place.
 * @param changes - All value changes evidenced by callbacks or membership.
 * @param before - Ordered paths and their node identities before delivery.
 * @param after - Paths and their node identities at the delivery endpoint.
 */
export function insertInferredValueChanges(
  callbacks: string[],
  changes: ReadonlySet<string>,
  before: ReadonlyMap<string, { node: unknown }>,
  after: ReadonlyMap<string, { node: unknown }>,
): void {
  const inferred = Array.from(changes).filter(
    (path) => !callbacks.includes(path),
  );
  if (!inferred.length) return;
  const ranks = new Map(
    Array.from(before.keys(), (path, rank) => [path, rank]),
  );
  const appended: string[] = [];
  for (const path of inferred) {
    const rank = ranks.get(path);
    const endpoint = after.get(path);
    if (
      rank === undefined ||
      (endpoint && endpoint.node === before.get(path)?.node)
    ) {
      appended.push(path);
      continue;
    }
    const next = callbacks.findIndex(
      (callback) => (ranks.get(callback) ?? Infinity) > rank,
    );
    callbacks.splice(next < 0 ? callbacks.length : next, 0, path);
  }
  for (const path of appended) callbacks.push(path);
}
