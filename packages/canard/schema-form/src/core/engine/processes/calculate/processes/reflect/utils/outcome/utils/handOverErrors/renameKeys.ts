/**
 * Give the entries of some keys to other keys. The order of the entries is not kept: no reader of these tables shows it.
 * @param table - A table by record, changed in place; none has nothing to give
 * @param successors - The new key of each key that ended
 */
export function renameKeys<Key, Value>(
  table: Map<Key, Value> | undefined,
  successors: ReadonlyMap<unknown, Key & object>,
): void {
  if (!table?.size) return;
  for (const [previous, next] of successors as ReadonlyMap<Key, Key>) {
    const value = table.get(previous);
    if (value === undefined) continue;
    table.delete(previous);
    table.set(next, value);
  }
}
