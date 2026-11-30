import type { BlueprintChildEntry } from '../../../blueprint';
import type { InstanceId } from '../../types/address';
import type { FieldSource } from '../../types/sourceState';

/** The item-kind fold holding an array position and its stored source. */
export interface ItemOwner {
  /** Authored candidate whose kind template keys the fold. */
  readonly entry: BlueprintChildEntry;
  /** Stored source of that fold at the position. */
  readonly source: FieldSource;
}

/**
 * Choose the item-kind fold that holds a position, by the one order every reader and writer uses:
 * input not yet bound to a fold, then the fold live in the preceding solution, then a fold with a
 * lifetime, then the first fold with a retained source.
 * @param entries - The position's candidates in authored order, one per kind template
 * @param readSource - Stored source of a candidate's fold at the position, absent when none is stored
 * @param wasLive - Whether a lifetime was live in the preceding solution
 * @returns The owning fold, or absence when no fold of the position stores a source
 */
export function findItemOwner(
  entries: readonly BlueprintChildEntry[],
  readSource: (entry: BlueprintChildEntry) => FieldSource | undefined,
  wasLive: (instance: InstanceId) => boolean,
): ItemOwner | undefined {
  let live: ItemOwner | undefined;
  let owned: ItemOwner | undefined;
  let retained: ItemOwner | undefined;
  for (const entry of entries) {
    const source = readSource(entry);
    if (source === undefined) continue;
    if (source.unboundItem) return { entry, source };
    retained ??= { entry, source };
    if (source.instance === undefined) continue;
    owned ??= { entry, source };
    if (wasLive(source.instance)) live ??= { entry, source };
  }
  return live ?? owned ?? retained;
}
