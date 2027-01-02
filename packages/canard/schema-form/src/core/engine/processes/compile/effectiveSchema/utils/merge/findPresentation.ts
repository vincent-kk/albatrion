import { readMemo } from '../../../../../foundations/utils/cache/readMemo';
import type { MergedResults } from '../../types/options';
import { type Entries, nameEntries } from './findPresentation/nameEntries';

/**
 * Find a kept group with the same values, so that a change of other hints gives an input the group it had.
 * @param groups - The kept groups of a node.
 * @param entries - The keys with their values.
 */
export const findPresentation = (
  groups: MergedResults['presentations'],
  entries: Entries,
): object | undefined =>
  readMemo(groups, nameEntries(entries))?.find((group) => {
    const kept = Object.entries(group);
    return (
      kept.length === entries.size &&
      kept.every(([key, value]) => Object.is(value, entries.get(key)))
    );
  });
