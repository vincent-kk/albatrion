/** An authored schema, or a group of one. */
type Schema = Readonly<Record<string, unknown>>;

/**
 * Apply keys for which the ordered last supplier differs from the ordinary one.
 * @param target - Owned metadata to update.
 * @param before - Records in ordinary order.
 * @param after - Records in single-value order.
 * @param excluded - Keys reduced by independent rules.
 * @param groups - Nested hint records handled separately.
 * @returns Whether any key changed its supplier.
 */
export function applyChangedKeys(
  target: Record<string, unknown>, before: readonly Schema[], after: readonly Schema[],
  excluded: ReadonlySet<string>, groups?: ReadonlySet<string>,
): boolean {
  const winners = new Map<string, Schema>();
  for (const schema of before)
    for (const key of Object.keys(schema))
      if (!excluded.has(key) && !groups?.has(key)) winners.set(key, schema);
  let changed = false;
  for (let index = after.length - 1; index >= 0; index--) {
    const schema = after[index];
    for (const key of Object.keys(schema)) {
      const previous = winners.get(key);
      if (!previous) continue;
      winners.delete(key);
      if (!Object.is(schema[key], previous[key])) {
        target[key] = schema[key];
        changed = true;
      }
    }
  }
  return changed;
}
