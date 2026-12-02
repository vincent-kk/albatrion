import { expect, it } from 'vitest';

import { clone } from '@winglet/common-utils/object';

import { FormErrorCode } from '@/schema-form/errors';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/** Form with a virtual target between two ordinary entries in one handler return. */
const schema: Schema = {
  type: 'object',
  properties: {
    source: {
      type: 'string',
      controls: {
        injectTo: (value: unknown) =>
          value === 'A'
            ? { '../before': 'first', '../v': 'invalid', '../after': 'last' }
            : undefined,
      },
    },
    before: { type: 'string' },
    real: { type: 'string' },
    after: { type: 'string' },
  },
  options: { virtual: { v: { fields: ['real'] } } },
};

it('refuses a malformed virtual reaction write while committing the caller and sibling entries', () => {
  const loaded = play(schema, { real: 'held' });
  const written = step(schema, loaded.state, { path: '/source', value: 'A' });
  expect(written.error).toBeUndefined();
  expect(written.readings.get('')?.output).toEqual({
    source: 'A',
    before: 'first',
    real: 'held',
    after: 'last',
  });
  expect(written.failures).toEqual([
    expect.objectContaining({
      code: FormErrorCode.InvalidVirtualNodeValues,
      origin: 'write',
      path: '/v',
      schemaPath: '#/properties/source/controls/injectTo',
      cause: expect.objectContaining({
        details: { path: '/v', expected: 1, received: 'invalid' },
      }),
    }),
  ]);
});

it('throws a malformed caller write before changing any virtual member', () => {
  const loaded = play(schema, { real: 'held' });
  const before = clone(loaded.state);
  const value = ['one', 'two'];
  expect(() => step(schema, loaded.state, { path: '/v', value })).toThrow(
    expect.objectContaining({
      code: FormErrorCode.InvalidVirtualNodeValues,
      details: { path: '/v', expected: 1, received: value },
    }),
  );
  expect(loaded.state).toEqual(before);
});
