import type { FieldSource } from '../../types/sourceState';

/**
 * Read a source from another store version only within the same slot lifetime.
 * Before allocation, array membership identifies which instance may take over the source.
 * @param sources - Earlier store version, if this operation has one
 * @param current - Binding whose source may be read
 * @returns The earlier source of that instance, if it occupied the slot
 */
export function readInstanceSource(
  sources: ReadonlyMap<string, FieldSource> | undefined,
  current: FieldSource,
): FieldSource | undefined {
  const earlier = sources?.get(current.slot);
  if (!earlier) return undefined;
  if (earlier.instance !== undefined)
    return earlier.instance === current.instance ? earlier : undefined;
  return earlier.itemMembership === current.itemMembership
    ? earlier
    : undefined;
}
