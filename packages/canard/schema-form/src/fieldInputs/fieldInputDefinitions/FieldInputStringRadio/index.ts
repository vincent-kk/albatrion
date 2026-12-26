import type { FieldInputDefinition } from '@/schema-form/types';
import { SCHEMA_TYPE_STRING } from '@/schema-form/constants/jsonSchemaTypes';

import { FieldInputStringRadio } from './FieldInputStringRadio';

/** Built-in radio group; matches string enums whose inputType is radio or radiogroup. */
export const FieldInputStringRadioDefinition = {
  Component: FieldInputStringRadio,
  test: ({ type, inputType, jsonSchema }) =>
    type === SCHEMA_TYPE_STRING &&
    (inputType === 'radio' || inputType === 'radiogroup') &&
    !!jsonSchema.enum?.length,
} satisfies FieldInputDefinition;
