import { expect, it } from 'vitest';

import { play } from './play';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';

it('keeps dependency reads local to each occurrence of an aliased definition', () => {
  const schema = {
    $defs: {
      entry: {
        type: 'object',
        properties: {
          value: { type: 'number' },
          read: { type: 'number', controls: { derived: '../value + 1' } },
        },
      },
    },
    type: 'object',
    properties: {
      first: { $ref: '#/$defs/entry' },
      second: { $ref: '#/$defs/entry' },
    },
  };
  const result = play(schema, { first: { value: 1 }, second: { value: 8 } });
  expect(result.readings.get('')?.output).toEqual({
    first: { value: 1, read: 2 },
    second: { value: 8, read: 9 },
  });
});

it('reuses a recursive declaration while materializing the supplied depth', () => {
  const result = play(
    {
      $defs: {
        link: {
          type: 'object',
          properties: {
            value: { type: 'number' },
            next: {
              $ref: '#/$defs/link',
              controls: { active: '../value > 0' },
            },
          },
        },
      },
      $ref: '#/$defs/link',
    },
    { value: 3, next: { value: 2, next: { value: 0 } } },
  );
  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    value: 3,
    next: { value: 2, next: { value: 0 } },
  });
  expect(result.readings.get('/next/next/next')?.isLive).toBe(false);
});

it('bounds recursive shape growth through one inherited default declaration', () => {
  const entry = catalogue.find(
    ({ line }) => line === 'budget/recursive-default-expansion-exhausts-budget',
  );
  if (!entry) throw new Error('Missing recursive defaults scene');
  expect(classifyScene(entry, 'sequential').comparison.readings).toMatchObject({
    budget: 'default',
    thrown: ['load default'],
  });
});
