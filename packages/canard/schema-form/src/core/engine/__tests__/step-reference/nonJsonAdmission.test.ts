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
