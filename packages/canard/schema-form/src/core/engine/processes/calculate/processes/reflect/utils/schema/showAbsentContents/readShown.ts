import type { EffectiveSchema } from '../../../../../../../structures/blueprint';

/** What was shown for a chain of keys, or by one key more. */
interface Shown {
  /** What one key more shows; it goes with the key. */
  readonly next: WeakMap<object, Shown>;
  /** What this chain itself shows; absent until it was asked. */
  effective?: EffectiveSchema;
}

/** The chains of all forms; each entry goes with the object it is found by. */
const shown: Shown = { next: new WeakMap() };

/**
 * Find what was shown already for all of the given objects, so that one selection shows one object. Each of them can change alone:
 * a row that can be a list or an object has facts about both.
 * @param keys - Everything the shown schema is made of, in a fixed order.
 * @returns The place that keeps it, empty the first time.
 */
export const readShown = (keys: readonly object[]): Shown =>
  keys.reduce<Shown>(({ next }, key) => {
    const held: Shown = next.get(key) ?? { next: new WeakMap() };
    next.set(key, held);
    return held;
  }, shown);
