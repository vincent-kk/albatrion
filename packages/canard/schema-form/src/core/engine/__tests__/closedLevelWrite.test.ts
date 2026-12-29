import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const when = (active: string, schema: object) => ({
  ...schema,
  controls: { active },
});
const open = (schema: object, defaultValue: object) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
  });

it('keeps a value written to a level that has not opened, when the same input shows its definition', () => {
  const root = open(
    {
      properties: { b: number },
      allOf: [
        when('./b === 1', { properties: { p: refer('D') } }),
        when('./b !== 1', { properties: { p: refer('E') } }),
      ],
      $defs: {
        D: {
          type: 'object',
          properties: {
            x: number,
            g: number,
            n: when('../g === 1', refer('D')),
          },
        },
        E: { type: 'object', properties: { g: number, n: number } },
      },
    },
    { b: 0, p: { g: 1 } },
  );
  root.setValue({ b: 1, p: { n: { g: 2, x: 7 } } }, SetValueOption.Merge);
  expect(root.value).toEqual({ b: 1, p: { g: 1, n: { x: 7, g: 2 } } });
});
