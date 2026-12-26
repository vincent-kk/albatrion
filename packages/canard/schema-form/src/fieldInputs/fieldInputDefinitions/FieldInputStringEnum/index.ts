import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_STRING } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputStringEnum } from './FieldInputStringEnum';

/** Built-in select; matches strings with a non-empty enum. */
export const FieldInputStringEnumDefinition = {
  Component: FieldInputStringEnum,
  test: ({ type, jsonSchema }) =>
    type === SCHEMA_TYPE_STRING && !!jsonSchema.enum?.length,
} satisfies FieldInputDefinition;
