import { runInNewContext } from 'node:vm';

import { expect, it } from 'vitest';

import { play } from './play';

const schema = {
  type: 'object',
  properties: {
    field: { type: 'object', options: { terminal: true } },
    list: { type: 'array', items: { type: 'object' } },
    keep: { type: 'number' },
  },
};

const cycle: Record<string, unknown> = {};
cycle.self = cycle;

it('refuses a cyclic load as a whole', () => {
  const result = play(schema, { field: cycle, keep: 1 });
  expect(result.readings.get('')?.output).toEqual({});
});

it('refuses a cyclic caller write before replacing the addressed source', () => {
  const result = play(
    schema,
    { field: { n: 1 } },
    {
      path: '/field',
      value: { cycle, n: 2 },
      merge: true,
    },
  );
  expect(result.readings.get('/field')?.output).toEqual({ n: 1 });
});

it('refuses a cyclic membership edit before adding an item', () => {
  const result = play(
    schema,
    { list: [{ n: 1 }] },
    {
      kind: 'push',
      path: '/list',
      value: cycle,
    },
  );
  expect(result.readings.get('/list')?.output).toEqual([{ n: 1 }]);
});

it('releases a load formula when its default is refused', () => {
  const result = play(
    {
      type: 'number',
      default: cycle,
      controls: { derived: '42' },
    },
    undefined,
  );
  expect(result.readings.get('')?.output).toBe(42);
});

it('copies repeated siblings and preserves leaf identities', () => {
  const date = new Date(0);
  const callback = () => undefined;
  const shared = { date, callback, big: 1n };
  const result = play(schema, { field: { a: shared, b: shared } });
  const payload = result.readings.get('/field')?.output;
  expect(payload).toEqual({ a: shared, b: shared });
  expect(payload).not.toBeUndefined();
  if (!payload || typeof payload !== 'object')
    throw new Error('Expected a payload');
  const first = Reflect.get(payload, 'a');
  const second = Reflect.get(payload, 'b');
  expect(first).not.toBe(shared);
  expect(first).not.toBe(second);
  expect(first.date).toBe(date);
  expect(first.callback).toBe(callback);
});

it('does not traverse the interior of an opaque leaf across successive writes', () => {
  const leaf = { [Symbol.toStringTag]: 'Opaque' };
  Object.defineProperty(leaf, 'self', { value: leaf, enumerable: true });
  const result = play(schema, { field: { leaf } }, { path: '/keep', value: 1 });
  const payload = result.readings.get('/field')?.output;
  if (!payload || typeof payload !== 'object')
    throw new Error('Expected a payload');
  expect(Reflect.get(payload, 'leaf')).toBe(leaf);
});

it('loads a foreign plain object as copied data and keeps a tagged leaf by identity', () => {
  const foreign: unknown = runInNewContext('({ n: 1 })');
  const tagged = { n: 2, [Symbol.toStringTag]: 'Opaque' };
  const result = play(schema, { field: { foreign, tagged } });
  const payload = result.readings.get('/field')?.output;
  if (!payload || typeof payload !== 'object')
    throw new Error('Expected a payload');
  expect(Reflect.get(payload, 'foreign')).toEqual({ n: 1 });
  expect(Reflect.get(payload, 'foreign')).not.toBe(foreign);
  expect(Reflect.get(payload, 'tagged')).toBe(tagged);
});

it('copies the own keys of an object one step below a null prototype', () => {
  const record: object = Object.create(Object.create(null), {
    n: { value: 1, enumerable: true },
  });
  const result = play(schema, { field: { record } });
  const payload = result.readings.get('/field')?.output;
  if (!payload || typeof payload !== 'object')
    throw new Error('Expected a payload');
  expect(Reflect.get(payload, 'record')).toEqual({ n: 1 });
  expect(Reflect.get(payload, 'record')).not.toBe(record);
});
