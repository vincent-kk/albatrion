import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '../../../../../../../__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';

const number = { type: 'number' };
const when = (active: string, p: object) => ({
  controls: { active },
  properties: { p },
});

/** A declaration without a type belongs to every layout of its field, and shows its clauses once. */
it.each<[string, object[]]>([
  [
    'beside declarations of two types',
    [
      when('./a === 0', { allOf: [{ minimum: 3 }] }),
      when('./a === 1', number),
      when('./a === 2', { type: 'string' }),
    ],
  ],
  [
    'when a piece of its own gives another type',
    [
      when('./a === 0', {
        allOf: [{ minimum: 3 }, { ...number, controls: { active: '../a === 1' } }],
      }),
      when('./a === 2', { type: 'string' }),
    ],
  ],
])('shows the clauses of a declaration without a type once %s', (_, allOf) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number },
      allOf,
    } as AuthoredSchema,
    defaultValue: { a: 0, p: 5 } as never,
  });
  const [{ properties }] = allOf as { properties: { p: { allOf: object[] } } }[];
  expect(root.find('/p')!.jsonSchema).toMatchObject({
    allOf: properties.p.allOf,
  });
});
