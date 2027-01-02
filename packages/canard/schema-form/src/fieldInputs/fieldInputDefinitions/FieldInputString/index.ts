import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_STRING } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputString } from './FieldInputString';

export { FieldInputString } from './FieldInputString';

/** Match the ordinary string fallback after more specific definitions. */
export const FieldInputStringDefinition = {
  Component: FieldInputString,
  test: { type: SCHEMA_TYPE_STRING },
} satisfies FieldInputDefinition;
