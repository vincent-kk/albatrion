/**
 * Label author-owned functions before compilation or mounting has used them. Observed: an authored function is
 * handed back to its author unchanged (rule B1 class 2), so its identity is compared with the base.
 * @param input - Shared authored schema and operation values
 * @returns Stable labels independent of the order in which handlers fire
 */
export function labelAuthoredFunctions(input: unknown): WeakMap<object, number> {
  const labels = new WeakMap<object, number>();
  const seen = new WeakSet<object>();
  let next = 0;
  const visit = (value: unknown) => {
    if (typeof value === 'function') {
      if (!labels.has(value)) labels.set(value, next++);
    } else if (value && typeof value === 'object' && !seen.has(value)) {
      seen.add(value);
      for (const key of Reflect.ownKeys(value))
        visit(Reflect.get(value, key));
    }
  };
  visit(input);
  return labels;
}
