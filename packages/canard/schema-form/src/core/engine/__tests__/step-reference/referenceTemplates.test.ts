import { expect, it } from 'vitest';

import { play } from './play';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import type { Schema } from './types';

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

it('charges repeated recursive shape demand to the active declaration', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: {
          next: { $ref: '#/$defs/L', controls: { active: true } },
        },
      },
    },
    $ref: '#/$defs/L',
  };
  const result = play(schema, {});
  expect(result.error).toEqual({
    kind: 'materialize',
    members: [
      expect.objectContaining({
        path: '/next'.repeat(66),
        schemaPath: '#/$defs/L/properties/next/controls/active',
      }),
    ],
  });
});

it('charges recursive shape demand from a derived object to the formula', () => {
  const result = play(
    {
      $defs: {
        L: {
          type: 'object',
          controls: { derived: '({ next: {} })' },
          properties: { next: { $ref: '#/$defs/L' } },
        },
      },
      $ref: '#/$defs/L',
    },
    {},
  );
  expect(result.error).toEqual({
    kind: 'materialize',
    members: [
      expect.objectContaining({
        schemaPath: '#/$defs/L/controls/derived',
      }),
    ],
  });
});

it('materializes eighty supplied recursive links without a reaction charge', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { $ref: '#/$defs/L' } },
      },
    },
    $ref: '#/$defs/L',
  };
  let input: Schema = { value: 0 };
  for (let depth = 0; depth < 80; depth++) input = { next: input };
  const result = play(schema, input);
  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual(input);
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
