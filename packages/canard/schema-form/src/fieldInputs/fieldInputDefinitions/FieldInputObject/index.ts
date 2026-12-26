import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputObject } from './FieldInputObject';

/** Built-in object input; matches every object node. */
export const FieldInputObjectDefinition = {
  Component: FieldInputObject,
  test: { type: SCHEMA_TYPE_OBJECT },
} satisfies FieldInputDefinition;
