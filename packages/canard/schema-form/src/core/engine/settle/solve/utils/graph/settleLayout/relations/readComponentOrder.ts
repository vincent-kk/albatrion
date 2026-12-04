/** Singleton components occupy their ordinal directly in the kept order. */
export type ComponentEntry = number | readonly number[];

/**
 * Expose ordered component members without retaining a row for each singleton.
 * @param order - The installed sequence of singleton and multi-member entries
 * @returns Components in dependency-compatible order
 */
export function* readComponentOrder(
  order: readonly ComponentEntry[],
): IterableIterator<readonly number[]> {
  for (const entry of order) yield typeof entry === 'number' ? [entry] : entry;
}
