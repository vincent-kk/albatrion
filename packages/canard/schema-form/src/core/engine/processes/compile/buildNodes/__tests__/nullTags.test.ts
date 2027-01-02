import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

/** Open a form with the tag null, by how the host states the tag and by what its branch takes. */
const open = (host: object, tag: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: host },
      oneOf: [{ properties: { kind: tag, x: { type: 'number', default: 9 } } }],
    } as AuthoredSchema,
    defaultValue: { kind: null } as never,
  }).outputValue;

/** Every output is the answer of the Lean model. */
it.each([{ type: ['number', 'null'] }, { type: 'string', nullable: true }])(
  'opens a branch whose tag is null below a host that takes null: %j',
  (host) => {
    for (const tag of [{ const: null }, { enum: [null] }])
      expect(open(host, tag)).toEqual({ kind: null, x: 9 });
  },
);

it('keeps a branch whose tag is null closed below a host that does not take null', () => {
  expect(open({ type: 'number' }, { const: null })).not.toHaveProperty('x');
});

/** Every output is the answer of the Lean model. */
it('opens the branch whose tag is null beside one with another tag when no host states the type', () => {
  const node = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      controls: { discriminator: 'kind' },
      oneOf: [
        { properties: { kind: { const: null }, x: { type: 'number', default: 9 } } },
        { properties: { kind: { const: 1 }, z: { type: 'number', default: 6 } } },
      ],
    } as AuthoredSchema,
    defaultValue: { kind: null } as never,
  });
  expect(node.outputValue).toEqual({ kind: null, x: 9 });
  expect(node.find('/kind')).toMatchObject({ type: 'number', isNullable: true });
  node.find('/kind')?.setValue(1 as never);
  expect(node.outputValue).toEqual({ kind: 1, z: 6 });
});
