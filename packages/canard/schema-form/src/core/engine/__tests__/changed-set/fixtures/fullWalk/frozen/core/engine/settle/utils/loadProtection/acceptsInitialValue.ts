// Frozen for judge W from src/core/engine/settle/utils/loadProtection/acceptsInitialValue.ts at 544b08ba1.
import { readAcceptedValue } from '../../../behaviors/utils/parse/readAcceptedValue';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { ReadLoadTypes } from '@/schema-form/core/engine/settle/types/sourceState';

/**
 * Judge an initial source before composition or omission, leaving opaque keys intact.
 * @param readTypes - Selected kinds at each concrete field
 * @param path - Address of this part of the initial source
 * @param value - Initial raw source, including absence
 * @returns Whether the initial source protects this place
 */
export const acceptsInitialValue = (
  readTypes: ReadLoadTypes,
  path: FieldPath,
  value: ModelValue,
): value is Exclude<ModelValue, undefined> => {
  if (value === undefined) return false;
  const types = readTypes(path);
  return types === undefined || readAcceptedValue(value, types) !== undefined;
};
