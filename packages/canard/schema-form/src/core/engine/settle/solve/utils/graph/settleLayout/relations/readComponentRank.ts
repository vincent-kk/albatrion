import type { ComponentEntry } from './componentEntries';

/**
 * Resolve the canonical completion position carried by this relation entry.
 * @param entry - Direct singleton position, packed retry coordinate, or loop record
 * @param ordinal - Authored ordinal used when the position has no exception
 * @param width - Number of occurrence addresses in the relation
 * @returns The rank shared by every member of the component
 */
export function readComponentRank(entry: ComponentEntry | undefined, ordinal: number, width: number): number {
  if (entry === undefined) return ordinal;
  if (typeof entry !== 'number') return entry.rank;
  return entry < 0 ? (-entry - 1) % width : entry;
}
