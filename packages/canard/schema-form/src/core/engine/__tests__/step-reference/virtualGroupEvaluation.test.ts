import { expect, it, vi } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('reevaluates the shared tuple when a feedback loop changes its arguments', () => {
  const tuple = vi.fn((value: unknown) => [value, value]);
  const schema: Schema = {
    type: 'object',
    properties: {
      src: {
        type: 'string',
        controls: { derived: '../a === undefined ? "first" : "last"' },
      },
      a: { type: 'string' },
      b: { type: 'string' },
    },
    options: {
      virtual: {
        g: { fields: ['a', 'b'], controls: { derived: '@.tuple(../src)' } },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: {},
    context: { tuple },
  });
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({
    src: 'last',
    a: 'last',
    b: 'last',
  });
  expect(tuple.mock.calls).toEqual([['first'], ['last']]);
});

it('evaluates distinct group occurrences separately even at equal inputs', () => {
  const tuple = vi.fn((value: unknown) => [value, value]);
  const schema: Schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        seed: { type: 'string' },
        a: { type: 'string', controls: { watch: ['../extra'] } },
        b: { type: 'string' },
        extra: { type: 'string' },
      },
      options: {
        virtual: {
          g: { fields: ['a', 'b'], controls: { derived: '@.tuple(../seed)' } },
        },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: [
      { seed: 'same', extra: 'one' },
      { seed: 'same', extra: 'two' },
    ],
    context: { tuple },
  });
  expect(loaded.readings.get('')?.output).toEqual([
    { seed: 'same', extra: 'one', a: 'same', b: 'same' },
    { seed: 'same', extra: 'two', a: 'same', b: 'same' },
  ]);
  expect(tuple.mock.calls).toEqual([['same'], ['same']]);
});
