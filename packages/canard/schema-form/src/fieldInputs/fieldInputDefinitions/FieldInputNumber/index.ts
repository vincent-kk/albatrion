import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_NUMBER } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputNumber } from './FieldInputNumber';

/** Built-in number input; matches every number node. */
export const FieldInputNumberDefinition = {
  Component: FieldInputNumber,
  test: { type: SCHEMA_TYPE_NUMBER },
} satisfies FieldInputDefinition;
