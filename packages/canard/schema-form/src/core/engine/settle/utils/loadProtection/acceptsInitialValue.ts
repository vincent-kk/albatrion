import { readAcceptedValue } from '../../../behaviors';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { ReadProtectionTypes } from '../../types/sourceState';

/**
 * Judge an initial source before composition or omission, leaving opaque keys intact.
 * @param readTypes - Selected kinds at each concrete field
 * @param path - Address of this part of the initial source
 * @param value - Initial raw source, including absence
 * @returns Whether the initial source protects this place
 */
export const acceptsInitialValue = (
  readTypes: ReadProtectionTypes,
  path: FieldPath,
  value: ModelValue,
): value is Exclude<ModelValue, undefined> => {
  if (value === undefined) return false;
  const types = readTypes(path);
  return types === undefined || readAcceptedValue(value, types) !== undefined;
};
