import { measurement } from './counts';

/** Preserve store identity across repeated bindings within a Solve. */
const observed = new WeakMap<object, ReadonlyMap<string, unknown>>();

/**
 * Observe logical source-map gets while leaving immutable source values unchanged.
 * @param store - Field sources from the current, caller, or selected candidate view
 * @returns The original map behavior with get counted once at the outer lookup
 */
export function observeSourceLookups<Value>(
  store: ReadonlyMap<string, Value>,
): ReadonlyMap<string, Value> {
  const existing = observed.get(store);
  if (existing) return existing as ReadonlyMap<string, Value>;
  const instrumented = new Proxy(store, {
    get(target, property) {
      if (property === 'get')
        return (slot: string) => {
          const { current, isSolving } = measurement;
          if (!current || !isSolving || measurement.isReadingSource)
            return target.get(slot);
          current.sourceLookups++;
          measurement.isReadingSource = true;
          try {
            return target.get(slot);
          } finally {
            measurement.isReadingSource = false;
          }
        };
      const method: unknown = Reflect.get(target, property, target);
      return typeof method === 'function' ? method.bind(target) : method;
    },
  });
  observed.set(store, instrumented);
  observed.set(instrumented, instrumented);
  return instrumented;
}
