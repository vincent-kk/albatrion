import { freezeValueCopy } from './freezeValueCopy';
import { reusePublishedValue } from './reusePublishedValue';

/** A frozen path and value published for a retained source. */
export type InactiveEntry = Readonly<{ path: string; value: unknown }>;

/**
 * Share one retained source's frozen entry across every record that lists it.
 * @param previous - The last entry published for the same source and path
 * @param path - Current public path of the source
 * @param value - Stored value, which can contain mutable store objects
 * @returns The previous entry for equal content, or an entry with a frozen value copy
 */
export function reuseInactiveEntry(
  previous: InactiveEntry | undefined,
  path: string,
  value: unknown,
): InactiveEntry {
  const kept = reusePublishedValue(previous ? [previous.value] : [], value);
  return previous && Object.is(kept, previous.value)
    ? previous
    : Object.freeze({ path, value: freezeValueCopy(kept) });
}
