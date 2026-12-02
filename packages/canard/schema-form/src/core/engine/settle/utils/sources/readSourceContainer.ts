import type { SchemaTypeName } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';

/**
 * Choose the envelope through which a split source is read.
 * @param source - Slot storing each container layout separately
 * @param types - Selected kinds for a split layout, or empty for the last raw kind
 * @returns Kind of the selected envelope, which may itself be absent
 */
export function readSourceContainer(
  source: FieldSource,
  types: readonly SchemaTypeName[],
): 'object' | 'array' | undefined {
  const kind = types.find((type) => type !== 'null');
  return (kind === 'object' || kind === 'array') &&
    types.every((type) => type === kind || type === 'null')
    ? kind
    : (source.rawContainer ??
        (source.array?.isExtentOnly ? 'array' : undefined));
}
