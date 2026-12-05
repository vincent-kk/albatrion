import type { ComponentEntry } from './componentEntries';

/**
 * Address the canonically ordered partition directly by reader ordinal.
 * @param components - Components in predecessor-first order
 * @returns Exception coordinates for rank changes and multi-member components
 */
export function indexComponents(
  components: readonly (readonly number[])[],
): (ComponentEntry | undefined)[] {
  const entries: (ComponentEntry | undefined)[] = [];
  for (const [rank, members] of components.entries()) {
    if (members.length === 1 && members[0] === rank) continue;
    const entry = members.length === 1 ? rank : { members, rank };
    for (const member of members) entries[member] = entry;
  }
  return entries;
}
