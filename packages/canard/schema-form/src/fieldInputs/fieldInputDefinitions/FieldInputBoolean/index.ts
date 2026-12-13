import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_BOOLEAN } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputBoolean } from './FieldInputBoolean';

/** Built-in boolean input; matches every boolean node. */
export const FieldInputBooleanDefinition = {
  Component: FieldInputBoolean,
  test: { type: SCHEMA_TYPE_BOOLEAN },
} satisfies FieldInputDefinition;
