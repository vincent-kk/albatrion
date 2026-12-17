import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { readScene } from './scene-comparison/readScene';

it('commits the reactions to an intermediate value that a later write restores', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "../b": v === 1 ? 7 : undefined })' },
      },
      b: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(
    schema,
    { a: 0, b: 0 },
    {
      kind: 'batch',
      writes: [
        { path: '/a', value: 1 },
        { path: '/a', value: 0 },
      ],
    },
  );
  expect(result.readings.get('')?.output).toEqual({ a: 0, b: 7 });
});

it('reads a new scalar value at its call inside a batch', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: 'number' } },
  } as const;
  const { readings } = readScene(
    {
      id: 'batch-sees-scalar-write',
      origin: 'The note reads the completed write.',
      schema,
      load: { a: 0 },
      steps: [{ set: '/a', value: 1 }, { note: 'inside' }],
      probes: ['value /a'],
      modes: ['batch'],
      state: 'expected',
      expected: {},
    },
    'batch',
    schema,
    [],
    {},
  );
  expect(readings['inside: value /a']).toBe(1);
  expect(readings['value /a']).toBe(1);
});

it('reads an edit to the newly pushed item inside a batch', () => {
  const schema = { type: 'array', items: { type: 'number' } } as const;
  const { readings } = readScene(
    {
      id: 'batch-sees-each-write',
      origin: 'Each batch member is a settlement.',
      schema,
      load: [0],
      steps: [
        { push: '', value: 1 },
        { note: 'after push' },
        { set: '/1', value: 2 },
        { note: 'after write' },
      ],
      probes: ['value /1', 'value '],
      modes: ['batch'],
      state: 'expected',
      expected: {},
    },
    'batch',
    schema,
    [],
    {},
  );
  expect(readings).toEqual({
    'after push: value /1': 1,
    'after push: value ': [0, 1],
    'after write: value /1': 2,
    'after write: value ': [0, 2],
    'value /1': 2,
    'value ': [0, 2],
    thrown: [],
  });
});

it('continues from budget fallback and keeps every settlement error for the edge', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        spin: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo:
              'v => ({ "../spin": v === undefined ? undefined : v + 1 })',
          },
        },
        save: { type: JSON_VALUE_TYPES },
      },
    },
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/spin', value: 0 },
        { path: '/spin', value: 1 },
        { path: '/save', value: true },
      ],
    },
  );
  expect(result.errors?.map(({ kind }) => kind)).toEqual(['inject', 'inject']);
  expect(result.readings.get('')?.output).toEqual({ spin: 1, save: true });
});
