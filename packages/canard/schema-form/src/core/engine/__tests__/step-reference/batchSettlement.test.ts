import { expect, it } from 'vitest';

import { generateForm } from './generateForm';
import { play } from './play';
import { readScene } from './scene-comparison/readScene';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import { step } from './step';

it('commits the reactions to an intermediate value that a later write restores', () => {
  const schema = {
    properties: {
      a: {
        controls: { injectTo: 'v => ({ "../b": v === 1 ? 7 : undefined })' },
      },
      b: {},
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
  const composed = play(
    schema,
    { a: 0, b: 0 },
    {
      kind: 'batch',
      batchMode: 'composed',
      writes: [
        { path: '/a', value: 1 },
        { path: '/a', value: 0 },
      ],
    },
  );
  expect(composed.readings.get('')?.output).toEqual({ a: 0, b: 0 });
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
      properties: {
        spin: {
          controls: {
            injectTo:
              'v => ({ "../spin": v === undefined ? undefined : v + 1 })',
          },
        },
        save: {},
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

it.each([0, 60, 120, 180, 240, 300, 360])(
  'preserves every stored and solved reading across a batch for generated forms beginning at %i',
  (start) => {
    for (const seed of selectGeneratedSeeds(
      start,
      Math.min(start + 60, 380),
      (seed) => generateForm(seed).features,
    )) {
      const {
        schema,
        operations: [load, ...operations],
      } = generateForm(seed);
      const initial = step(schema, undefined, load.operation);
      const writes = operations.flatMap(({ operation }) =>
        'kind' in operation && operation.kind === 'batch'
          ? operation.writes
          : [operation],
      );
      const batch = step(schema, initial.state, { kind: 'batch', writes });
      const sequence = writes.reduce(
        (before, write) => step(schema, before.state, write),
        initial,
      );
      expect(batch.state, 'form ' + seed).toEqual(sequence.state);
      expect(batch.readings, 'form ' + seed).toEqual(sequence.readings);
    }
  },
);
