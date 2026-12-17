import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';

it('recomputes a formula after sixty-five independent defaults without a reaction charge', () => {
  const properties = Object.fromEntries(
    Array.from({ length: 65 }, (_, index) => [
      'p' + index,
      { type: 'number', default: 1 },
    ]),
  );
  const result = play(
    {
      type: 'object',
      properties: {
        inputs: { type: 'object', properties },
        d: {
          type: 'number',
          controls: { derived: 'Object.keys(../inputs ?? {}).length' },
        },
      },
    },
    {},
  );
  expect(result.error).toBeUndefined();
  expect(result.failures).toBeUndefined();
  expect(result.readings.get('/d')?.output).toBe(65);
});

it('lineage does not charge a different declaration', () => {
  const properties = Object.fromEntries(
    Array.from({ length: 65 }, (_, index) => [
      'a' + (index + 1),
      {
        items: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: (value: unknown) =>
              typeof value !== 'number'
                ? {}
                : index === 64
                  ? { '../../done': value }
                  : { ['../../a' + (index + 2)]: [value + 1] },
          },
        },
      },
    ]),
  );
  const result = play(
    {
      type: 'object',
      properties: { ...properties, done: { type: JSON_VALUE_TYPES } },
    },
    { a1: [] },
    { path: '/a1', value: [1] },
  );
  expect(result.error).toBeUndefined();
  expect(result.calls).toHaveLength(65);
  expect(result.readings.get('/done')?.output).toBe(65);
});
