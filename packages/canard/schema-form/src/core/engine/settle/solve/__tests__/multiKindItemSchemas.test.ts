import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../types/jsonSchema';

/** The wildcard declaration supplies a union at every position. */
const items = {
  type: ['string', 'number'],
  title: 'Item',
} satisfies AuthoredSchema;

it('publishes each multi-kind item schema as if its routes were solved alone', () => {
  const base = { type: 'array', items } satisfies AuthoredSchema;
  const withFirstPosition = {
    ...base,
    allOf: [
      {
        controls: { active: '../narrow' },
        prefixItems: [{ type: 'number', maximum: 10 }],
      },
    ],
  } satisfies AuthoredSchema;

  /** Mount the same host pattern with the array's desired authored routes. */
  const mount = (list: AuthoredSchema, values: readonly unknown[]) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { narrow: { type: 'boolean' }, list },
      },
      defaultValue: { narrow: true, list: values },
    });
  const both = mount(withFirstPosition, [2, 'tail']);
  const first = mount(withFirstPosition, [2]);
  const tail = mount(base, ['tail']);

  const schema0 = both.find('/list/0')?.jsonSchema;
  const schema1 = both.find('/list/1')?.jsonSchema;
  expect(schema0).toStrictEqual(first.find('/list/0')?.jsonSchema);
  expect(schema1).toStrictEqual(tail.find('/list/0')?.jsonSchema);
  expect(schema0).toMatchObject({ type: ['number'], maximum: 10 });
  expect(schema1).toMatchObject({ type: ['string', 'number'] });
});
