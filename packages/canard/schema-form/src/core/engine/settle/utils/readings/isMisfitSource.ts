import { readAcceptedValue } from '../../../behaviors';
import type { SchemaTypeName } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';
import { readHeldSource } from '../sources/readHeldSource';

/**
 * Identify rejection at a field before composition or omission.
 * @param path - Address whose last token distinguishes array items
 * @param types - Selected kinds including null where allowed
 * @param source - Installed source of a live field
 * @param projected - Effective source supplied by a formula or a staged terminal transition
 * @returns Whether the source is present and unread, with empty items exempt
 */
export function isMisfitSource(
  path: FieldPath,
  types: readonly SchemaTypeName[],
  source: FieldSource,
  projected?: { readonly value: ModelValue },
): boolean {
  const raw = projected ? projected.value : readHeldSource(source);
  const isEmptyItem =
    raw === null &&
    typeof path.at(-1) === 'number' &&
    !types.includes('null') &&
    !types.includes('object') &&
    !types.includes('array');
  return (
    raw !== undefined &&
    !isEmptyItem &&
    readAcceptedValue(raw, types) === undefined
  );
}
