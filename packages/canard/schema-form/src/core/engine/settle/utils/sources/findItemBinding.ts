import type { BlueprintChildEntry } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';

/** The installed source bound to a position and the template that describes it. */
interface ItemBinding {
  /** Candidate owning this source. */
  readonly entry: BlueprintChildEntry;
  /** Current or as yet unbound source. */
  readonly source: FieldSource;
}

/**
 * Find the explicitly bound source of a position, including its initial unbound input.
 * @param entries - Distinct kind candidates for the position.
 * @param readSource - Installed source for one candidate of this position.
 * @returns The unique binding, or absence when no candidate has been bound or supplied.
 */
export function findItemBinding(
  entries: readonly BlueprintChildEntry[],
  readSource: (entry: BlueprintChildEntry) => FieldSource | undefined,
): ItemBinding | undefined {
  for (const entry of entries) {
    const source = readSource(entry);
    if (
      source &&
      (entries.length === 1 || source.isCurrentItemFold || source.unboundItem)
    )
      return { entry, source };
  }
  return undefined;
}
