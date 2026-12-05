import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';

/**
 * Change a sibling of a fixed compound formula supplier.
 * @param width - Number of published children consumed at one compound address
 * @returns A mounted computation and an unrelated edit with fixed reach.
 */
export function mountCompoundInputEdit(width: number) {
  const properties: Record<string, AuthoredSchema> = {};
  const payload: Record<string, number> = {};
  for (let index = 0; index < width; index++) {
    const key = `v${index}`;
    properties[key] = { type: 'number' };
    payload[key] = index + 1;
  }
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        payload: { type: 'object', properties },
        outside: { type: 'number' },
        result: { type: 'number', controls: { derived: '((data) => data.v0)(../payload)' } },
      },
    },
    defaultValue: { payload, outside: 0 },
    validationMode: ValidationMode.None,
  });
  return {
    root, path: ['outside'], reached: [['outside']], value: 1,
    expected: { payload, outside: 1, result: 1 },
  };
}
