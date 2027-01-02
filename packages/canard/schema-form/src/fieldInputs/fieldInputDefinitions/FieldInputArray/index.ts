import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputArray } from './FieldInputArray';

/** Built-in array input; matches every array node. */
export const FieldInputArrayDefinition = {
  Component: FieldInputArray,
  test: { type: SCHEMA_TYPE_ARRAY },
} satisfies FieldInputDefinition;
