import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_OBJECT,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { MisfitRecord } from '../../../../../../structures/record';

/**
 * Classify a source value for structured mismatch diagnostics.
 * @param value - Original input after static interpretation
 * @returns Stable JSON kind name or the exceptional numeric/other case
 */
export const receivedType = (value: unknown): MisfitRecord['received'] => {
  if (value === null) return SCHEMA_TYPE_NULL;
  if (typeof value === 'number')
    return !Number.isFinite(value)
      ? 'nonFinite'
      : Number.isInteger(value)
        ? SCHEMA_TYPE_INTEGER
        : SCHEMA_TYPE_NUMBER;
  if (typeof value === 'string') return SCHEMA_TYPE_STRING;
  if (typeof value === 'boolean') return SCHEMA_TYPE_BOOLEAN;
  if (isArray(value)) return SCHEMA_TYPE_ARRAY;
  if (typeof value === 'object') return SCHEMA_TYPE_OBJECT;
  return 'other';
};
