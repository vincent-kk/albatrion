import { defaultMeasurement } from './defaultWork';

/**
 * Count the entries a native slot clone just installed.
 * @param cloned - The exact result of an iterable Map construction
 * @returns The same map so its identity and reads are preserved
 */
export function observeSlotCopy<T extends ReadonlyMap<unknown, unknown>>(cloned: T): T {
  if (defaultMeasurement.current)
    defaultMeasurement.current.slotEntriesCloned += cloned.size;
  return cloned;
}
