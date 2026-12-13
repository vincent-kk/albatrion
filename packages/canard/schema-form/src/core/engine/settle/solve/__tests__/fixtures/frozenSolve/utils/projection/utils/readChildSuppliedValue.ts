// Frozen from 5d8267fd8 for the independent Solve oracle.
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { FieldPath } from '../../../../../../../types/address';
import type { ModelValue } from '../../../../../../../types/modelData';
import type { ModelObject } from '../../../../../../types/modelObject';

/**
 * Read a child portion without confusing a named property with an array position.
 * @param token - Declared route's final typed path segment
 * @param object - Accepted object source, if present
 * @param array - Accepted array source, if present
 * @returns Input for an address with no separately installed source
 */
export function readChildSuppliedValue(
  token: FieldPath[number] | undefined,
  object: ModelObject | undefined,
  array: readonly ModelValue[] | undefined,
): ModelValue {
  if (typeof token === 'number') return array?.[token];
  return token !== undefined && object && hasOwnProperty(object, token)
    ? object[token]
    : undefined;
}
