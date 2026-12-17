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

import type { SchemaTypeName } from '../../types/schemaType';

/**
 * Test membership without coercing the input.
 * @param value - Source or scalar conversion to check
 * @param kind - One selected JSON kind
 * @returns Whether the input belongs to that kind, with finite numbers also admitted as integers
 */
export const isMember = (
  value: unknown,
  kind: SchemaTypeName,
): boolean => {
  switch (kind) {
    case SCHEMA_TYPE_STRING:
      return typeof value === 'string';
    case SCHEMA_TYPE_NUMBER:
    case SCHEMA_TYPE_INTEGER:
      return typeof value === 'number' && Number.isFinite(value);
    case SCHEMA_TYPE_NULL:
      return value === null;
    case SCHEMA_TYPE_BOOLEAN:
      return typeof value === 'boolean';
    case SCHEMA_TYPE_OBJECT:
    case SCHEMA_TYPE_ARRAY:
      try {
        const array = isArray(value);
        return kind === SCHEMA_TYPE_ARRAY
          ? array
          : value !== null && typeof value === 'object' && !array;
      } catch {
        return false;
      }
  }
};
