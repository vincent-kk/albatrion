/**
 * Place inferred changes at their earlier tree position between direct callbacks.
 * Direct callbacks keep their original relative order and multiplicity.
 * @param callbacks - Ordered paths notified directly, updated in place.
 * @param changes - All value changes evidenced by callbacks or membership.
 * @param before - Tree order before the delivery.
 */
export function insertInferredValueChanges(
  callbacks: string[],
  changes: ReadonlySet<string>,
  before: Iterable<string>,
): void {
  const inferred = Array.from(changes).filter((path) => !callbacks.includes(path));
  if (!inferred.length) return;
  const ranks = new Map(Array.from(before, (path, rank) => [path, rank]));
  for (const path of inferred) {
    const rank = ranks.get(path) ?? Infinity;
    const next = callbacks.findIndex(
      (callback) => (ranks.get(callback) ?? Infinity) > rank,
    );
    callbacks.splice(next < 0 ? callbacks.length : next, 0, path);
  }
}
