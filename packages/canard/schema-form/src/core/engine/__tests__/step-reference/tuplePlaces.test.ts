import { expect, it } from 'vitest';

import { OutsideReferenceError } from './OutsideReferenceError';
import { play } from './play';
import { step } from './step';

it('gives an absent tuple presence through its fixed defaults like an object', () => {
  const schema = {
    properties: {
      tup: {
        prefixItems: [
          { type: 'string', default: 'a' },
          { type: 'number', default: 1 },
        ],
      },
      object: { properties: { value: { default: 2 } } },
      empty: { prefixItems: [{ type: 'number' }] },
    },
  };
  const loaded = play(schema, {});
  expect(loaded.readings.get('')?.output).toEqual({
    tup: ['a', 1],
    object: { value: 2 },
  });
  expect(loaded.readings.get('/empty/0')).toMatchObject({
    isLive: true,
    output: undefined,
  });
  expect(play(schema, { tup: ['z'] }).readings.get('/tup')?.output).toEqual([
    'z',
    1,
  ]);
  expect(play(schema, { tup: [] }).readings.get('/tup')?.output).toEqual([
    'a',
    1,
  ]);
});

it('fills an empty fixed position without replacing a supplied fixed position', () => {
  const schema = {
    properties: {
      t: {
        controls: { injectTo: 'v => ({ "/tup/0": "replaced", "/tup/1": 8 })' },
      },
      tup: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
      },
    },
  };
  const result = play(schema, { t: true, tup: ['z'] });
  expect(result.readings.get('/tup')?.output).toEqual(['z', 8]);
  expect(result.readings.get('/tup/0')?.keptSource).toBe('z');
  expect(result.readings.get('/tup/1')?.types).toEqual(['number']);
});

it('keeps absent prefix places addressable and emits null for a hole before a value', () => {
  const schema = {
    properties: { tup: { prefixItems: [{ type: 'string' }, { default: 1 }] } },
  };
  const result = play(schema, {});
  expect(result.readings.get('/tup')?.output).toEqual([null, 1]);
  expect(result.readings.get('/tup/0')).toMatchObject({
    isLive: true,
    keptSource: undefined,
    output: null,
  });
});

it('preserves fixed identities and allows edits in the declared homogeneous tail', () => {
  const schema = {
    properties: {
      tup: {
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'number', default: 2 },
      },
    },
  };
  const loaded = play(schema, { tup: ['z', 1, 7] });
  const pushed = step(schema, loaded.state, {
    kind: 'push',
    path: '/tup',
    value: undefined,
  });
  expect(pushed.readings.get('/tup')?.output).toEqual(['z', 1, 7, 2]);
  for (const path of ['/tup/0', '/tup/1'])
    expect(pushed.readings.get(path)?.instance).toBe(
      loaded.readings.get(path)?.instance,
    );
  expect(() =>
    step(schema, loaded.state, { kind: 'remove', path: '/tup', index: 0 }),
  ).toThrow(new OutsideReferenceError('prefixItems: fixed position'));
  expect(() =>
    step(schema, loaded.state, {
      kind: 'swap',
      path: '/tup',
      first: 1,
      second: 2,
    }),
  ).toThrow(new OutsideReferenceError('prefixItems: fixed position'));
  const tail = step(schema, pushed.state, {
    kind: 'remove',
    path: '/tup',
    index: 2,
  });
  expect(tail.readings.get('/tup')?.output).toEqual(['z', 1, 2]);
  expect(tail.readings.get('/tup/2')?.instance).toBe(
    pushed.readings.get('/tup/3')?.instance,
  );
});

it('resets fixed positions by their address in the last load', () => {
  const schema = {
    properties: {
      tup: {
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'number' },
      },
    },
  };
  const changed = play(
    schema,
    { tup: ['z', 1, 7] },
    { path: '/tup/1', value: 9 },
    { path: '/tup/2', value: 8 },
  );
  const reset = step(schema, changed.state, { kind: 'reset', path: '/tup/1' });
  expect(reset.readings.get('/tup')?.output).toEqual(['z', 1, 8]);
  const tail = step(schema, reset.state, { kind: 'reset', path: '/tup/2' });
  expect(tail.readings.get('/tup')?.output).toEqual(['z', 1, 7]);
});

it('rejects data beyond a tuple with no list tail', () => {
  const schema = {
    properties: { tup: { prefixItems: [{ type: 'number' }], items: false } },
  };
  expect(() => play(schema, { tup: [1, 2] })).toThrow(
    new OutsideReferenceError('prefixItems: list tail'),
  );
});
