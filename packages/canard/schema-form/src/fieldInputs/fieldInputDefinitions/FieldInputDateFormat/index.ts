import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_STRING } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputDateFormat } from './FieldInputDateFormat';

/** Built-in date input; matches strings whose format is a native date input type. */
export const FieldInputDateFormatDefinition = {
  Component: FieldInputDateFormat,
  test: {
    type: SCHEMA_TYPE_STRING,
    format: ['month', 'week', 'date', 'time', 'datetime-local'],
  },
} satisfies FieldInputDefinition;
