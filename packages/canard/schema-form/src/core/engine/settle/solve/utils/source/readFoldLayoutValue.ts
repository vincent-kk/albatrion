import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';

/**
 * Read the selected container portion when item declarations provide both layouts.
 * @param value - Source carried by the installed or pending item fold
 * @param types - Types selected for interpretation at the position
 * @returns The selected portion, or absence when the other portion holds the input
 */
export function readFoldLayoutValue(
  value: ModelValue,
  types: readonly SchemaTypeName[],
): ModelValue {
  const kind = types.find((type) => type !== 'null');
  if (types.some((type) => type !== kind && type !== 'null')) return value;
  if (kind === 'object' && isArray(value)) return undefined;
  if (kind === 'array' && isPlainObject(value)) return undefined;
  return value;
}
