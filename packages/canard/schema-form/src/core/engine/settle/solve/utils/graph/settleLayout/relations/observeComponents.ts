import type { ComponentEntry } from './componentEntries';
import { readComponentRank } from './readComponentRank';

/**
 * Recover every component when a consumer explicitly requests a whole-graph observation.
 * @param entries - Relation component coordinates addressed by occurrence ordinal
 * @param width - Number of authored occurrences, including ordinary singletons
 * @returns One ordered membership row per component
 */
export function observeComponents(
  entries: readonly (ComponentEntry | undefined)[],
  width: number,
): readonly (readonly number[])[] {
  const components: (readonly number[])[] = [];
  for (let ordinal = 0; ordinal < width; ordinal++) {
    const entry = entries[ordinal];
    if (typeof entry !== 'object') components[readComponentRank(entry, ordinal, width)] = [ordinal];
    else if (entry.members[0] === ordinal) components[entry.rank] = entry.members;
  }
  return components;
}
