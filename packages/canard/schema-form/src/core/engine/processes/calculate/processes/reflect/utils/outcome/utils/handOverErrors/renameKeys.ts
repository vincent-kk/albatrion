/**
 * Give the entries of some keys to other keys. The order of the entries is not kept: no reader of these tables shows it.
 * @param table - A table by record, changed in place; none has nothing to give
 * @param successors - The new key of each key that ended
 */
export function renameKeys<Value>(
  table: Map<unknown, Value> | undefined,
  successors: ReadonlyMap<unknown, object>,
): void {
  if (!table?.size) return;
  for (const [previous, next] of successors) {
    const value = table.get(previous);
    if (value === undefined) continue;
    table.delete(previous);
    table.set(next, value);
  }
}
