import {
  keepRecent,
  readRecent,
} from '../../../../../foundations/utils/cache/recentMap';
import type { MergedResults } from '../../types/options';

/** The keys of a group with their winning values. */
type Entries = ReadonlyMap<string, unknown>;

/** Name a group by its keys and simple values, in any order. Its other values are compared by identity. */
const nameEntries = (entries: Entries): string =>
  [...entries]
    .map(([key, value]) =>
      typeof value === 'object' ? key : key + '=' + String(value),
    )
    .sort()
    .join();

/**
 * Find the latest group with the same values, so that a change of other hints gives an input the group it had.
 * @param groups - The latest groups of a node.
 * @param entries - The keys with their values.
 */
export const findPresentation = (
  groups: MergedResults['presentations'],
  entries: Entries,
): object | undefined =>
  readRecent(groups, nameEntries(entries))?.find((group) => {
    const kept = Object.entries(group);
    return (
      kept.length === entries.size &&
      kept.every(([key, value]) => Object.is(value, entries.get(key)))
    );
  });

/** Keep a group as the one used last. */
export function keepPresentation(
  groups: MergedResults['presentations'],
  entries: Entries,
  group: object,
): void {
  const name = nameEntries(entries);
  const alike = readRecent(groups, name) ?? [];
  keepRecent(groups, name, [...alike, group].slice(-groups.limit));
}
