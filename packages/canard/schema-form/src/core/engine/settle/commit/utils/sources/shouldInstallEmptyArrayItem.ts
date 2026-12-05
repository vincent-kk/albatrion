import type { PublishedReadings } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Decide whether a clear holds an installed non-nullable leaf array position.
 * @param source - Binding and raw source selected for this checkpoint
 * @param sources - Working bindings with the current array extent
 * @param fields - Field readings from the selected checkpoint
 * @returns Whether to store the empty-position marker
 */
export function shouldInstallEmptyArrayItem(
  source: FieldSource,
  sources: ReadonlyMap<string, FieldSource>,
  fields: PublishedReadings['fields'],
): boolean {
  if (
    source.value !== undefined ||
    source.rawContainer !== undefined ||
    source.instance === undefined ||
    source.parentSlot === undefined
  )
    return false;
  const index = source.path.at(-1);
  if (typeof index !== 'number') return false;
  const parent = sources.get(source.parentSlot);
  if (
    index >=
    Math.max(parent?.array?.length ?? 0, parent?.retainedItemCount ?? 0)
  )
    return false;
  const reading = fields.get(source.instance);
  return (
    reading !== undefined &&
    reading.types.length > 0 &&
    reading.types.every(
      (kind) => kind !== 'null' && kind !== 'object' && kind !== 'array',
    )
  );
}
