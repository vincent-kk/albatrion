import type { SourceExtent } from '../../types/sourceExtent';
import type { FieldSource } from '../../types/sourceState';

/**
 * The extent of replacing an object source's own entries (rule F1): the keys whose own value was added, removed
 * or replaced, `none` when there is none, or `whole` when the source did not hold its own object entries before.
 * @param before - The source as installed before the edit
 * @param after - The object's own entries after the edit
 * @returns The extent the edit records
 */
export function readObjectExtent(before: FieldSource, after: Readonly<Record<string, unknown>>): SourceExtent {
  if (before.storage !== 'split' || before.rawContainer !== 'object' || !before.object) return 'whole';
  const prior = before.object;
  const changed = Object.keys(after).filter((key) => !Object.prototype.hasOwnProperty.call(prior, key) || !Object.is(prior[key], after[key]));
  for (const key of Object.keys(prior)) if (!Object.prototype.hasOwnProperty.call(after, key)) changed.push(key);
  return changed.length ? changed : 'none';
}
