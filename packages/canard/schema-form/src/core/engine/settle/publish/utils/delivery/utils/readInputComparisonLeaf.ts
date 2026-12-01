import type { ModelValue } from '../../../../types/modelData';
import type { PublishedReadings } from '../../../../types/solvedState';
import type { FieldSource } from '../../../../types/sourceState';

/** Private comparison token for a position that may be emitted as null or undefined. */
export const EMPTY_ITEM_COMPARISON = Object.freeze({ emptyItem: true });

/**
 * Read the installed scalar as it appears to a mounted input.
 * @param source - Exact slot being assembled into the comparison value
 * @param fields - Selected readings at delivery close, keyed by live lifetime
 * @param misfitPaths - Mismatch marks at the same endpoint
 * @returns The raw scalar or the token for the commit's empty item
 */
export function readInputComparisonLeaf(
  source: FieldSource,
  fields: PublishedReadings['fields'],
  misfitPaths: ReadonlySet<string>,
): ModelValue {
  if (
    source.value !== null ||
    typeof source.path.at(-1) !== 'number' ||
    source.instance === undefined
  )
    return source.value;
  const field = fields.get(source.instance);
  return field &&
    field.slot === source.slot &&
    field.value === undefined &&
    !misfitPaths.has(field.context.dataPath)
    ? EMPTY_ITEM_COMPARISON
    : source.value;
}
