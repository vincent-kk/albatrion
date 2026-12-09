import type { SchemaTypeName } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';

/**
 * Filter the installed container kind against a single selected container layout.
 * @param source - Slot holding one own source
 * @param types - Selected kinds, or empty for a kind-independent read
 * @returns The installed tag when the requested layout can read its envelope
 */
export function readSourceContainer(
  source: FieldSource,
  types: readonly SchemaTypeName[],
): 'object' | 'array' | undefined {
  const kind = types.find((type) => type !== 'null');
  return kind !== source.rawContainer &&
    (kind === 'object' || kind === 'array') &&
    types.every((type) => type === kind || type === 'null')
    ? undefined
    : source.rawContainer;
}
