import type { SchemaTypeName } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';

/**
 * Identify rejection at a field before composition or omission.
 * @param path - Address whose last token distinguishes array items
 * @param types - Selected kinds including null where allowed
 * @param raw - Field's own source
 * @param accepted - Local reading under the selected kinds
 * @param hasSource - Source presence, including a retained container envelope
 * @returns Whether the source is present and unread, with empty items exempt
 */
export function isMisfitSource(
  path: FieldPath,
  types: readonly SchemaTypeName[],
  raw: ModelValue,
  accepted: ModelValue,
  hasSource: boolean,
): boolean {
  const isEmptyItem =
    raw === null &&
    typeof path.at(-1) === 'number' &&
    !types.includes('null') &&
    !types.includes('object') &&
    !types.includes('array');
  return hasSource && accepted === undefined && !isEmptyItem;
}
