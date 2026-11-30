import { freezeValueCopy } from './freezeValueCopy';
import { reusePublishedValue } from './reusePublishedValue';

/**
 * Build one record's `inactiveValues` entries, keeping every entry whose path and value did not change.
 * @param previous - The record's last published list, absent when it never had one
 * @param values - Kept values by path in listing order; values may be live store objects
 * @returns Frozen entries in listing order; an unchanged entry is the previous entry object and
 * a new or changed entry holds a frozen copy of its value
 */
export function createInactiveEntries(
  previous: readonly { readonly path: string; readonly value: unknown }[] | undefined,
  values: ReadonlyMap<string, unknown>,
): { readonly path: string; readonly value: unknown }[] {
  const before = new Map(previous?.map((entry) => [entry.path, entry]));
  const entries: { readonly path: string; readonly value: unknown }[] = [];
  for (const [path, value] of values) {
    const old = before.get(path);
    const kept = reusePublishedValue(old ? [old.value] : [], value);
    entries.push(
      old && kept === old.value
        ? old
        : Object.freeze({ path, value: freezeValueCopy(kept) }),
    );
  }
  return entries;
}
