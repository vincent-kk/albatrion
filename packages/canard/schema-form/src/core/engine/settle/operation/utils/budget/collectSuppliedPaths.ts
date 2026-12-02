import { isArray } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';

/**
 * Identify supplied input at exact addresses before recursive discovery.
 * @param path - Root of the raw write
 * @param value - Compound raw input with known places, or scalar
 * @returns Addresses whose materialization is supplied rather than demanded
 */
export function collectSuppliedPaths(
  path: FieldPath,
  value: ModelValue,
): readonly FieldPath[] {
  if (value === undefined) return [];
  const paths = [path];
  if (isArray(value))
    for (let index = 0; index < value.length; index++)
      paths.push(...collectSuppliedPaths([...path, index], value[index]));
  else if (isPlainValueObject(value))
    for (const name of Object.getOwnPropertyNames(value))
      paths.push(...collectSuppliedPaths([...path, name], value[name]));
  return paths;
}
