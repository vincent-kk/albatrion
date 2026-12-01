import type { BlueprintChildEntry } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { hasItemKindFolds } from './hasItemKindFolds';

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
 * @throws Error when more than one candidate of the position is current or unbound:
 * the instance tree binds each position to at most one fold.
 */
export function findItemBinding(
  entries: readonly BlueprintChildEntry[],
  readSource: (entry: BlueprintChildEntry) => FieldSource | undefined,
): ItemBinding | undefined {
  let binding: ItemBinding | undefined;
  const hasFolds = hasItemKindFolds(entries);
  for (const entry of entries) {
    const source = readSource(entry);
    if (
      !source ||
      (hasFolds && !source.isCurrentItemFold && !source.unboundItem)
    )
      continue;
    if (binding)
      throw new Error('An array position must bind at most one item fold');
    binding = { entry, source };
  }
  return binding;
}
