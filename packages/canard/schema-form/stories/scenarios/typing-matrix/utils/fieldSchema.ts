import type { JSONSchema } from '../../../../src';
import { ControlledText } from '../components/ControlledText';
import type { InputKind } from '../types';

/**
 * Use the ordinary package input unless the cell specifies direct value control.
 * @param kind - The fixture's input policy.
 * @param schema - The leaf schema and the settings under test.
 * @returns A leaf schema declaring control for either controlled kind.
 */
export function fieldSchema(
  kind: InputKind,
  schema: JSONSchema = { type: 'string' },
): JSONSchema {
  if (kind === 'uncontrolled') return schema;
  return {
    ...schema,
    presentation: {
      ...schema.presentation,
      ...(kind === 'controlled' ? { FieldInput: ControlledText } : {}),
      controlled: true,
    },
  };
}
