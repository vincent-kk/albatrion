import { expect, it } from 'vitest';

import { compileSchema } from './compileSchema';
import { copySources } from './copySources';
import { indexReadings } from './indexReadings';
import { solveLayout } from './solveLayout';
import { step } from './step';

it('allocates entering array items and their children before the following array', () => {
  const item = { type: 'object', properties: { leaf: { type: 'number' } } };
  const array = {
    type: 'array',
    items: item,
    controls: { derived: '../on ? [{ leaf: 1 }, { leaf: 2 }] : []' },
  };
  const schema = {
    type: 'object',
    properties: { on: { type: 'boolean' }, z: array, a: array },
  };
  const initial = step(schema, undefined, {
    kind: 'load',
    value: { on: false },
  });
  const result = step(schema, initial.state, { path: '/on', value: true });
  const entrants = [...result.readings]
    .filter(([path]) => /^\/[za]\/\d/.test(path))
    .sort(([, left], [, right]) => left.instance - right.instance)
    .map(([path]) => path);
  expect(entrants).toEqual([
    '/z/0',
    '/z/0/leaf',
    '/z/1',
    '/z/1/leaf',
    '/a/0',
    '/a/0/leaf',
    '/a/1',
    '/a/1/leaf',
  ]);
});

it('allocates additions to an existing item before a later sibling item', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      outer: {
        type: 'array',
        controls: { derived: '../on ? [{}, {}] : undefined' },
        items: {
          type: 'object',
          properties: {
            inner: {
              type: 'array',
              items: { type: 'number' },
              controls: { derived: '/on ? [1] : []' },
            },
          },
        },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { on: false, outer: [{}] },
  });
  const root = copySources(loaded.state.sources);
  const trigger = root.children.get('on');
  if (!trigger) throw new Error('Missing layout trigger');
  trigger.raw = true;
  let nextInstance = loaded.state.nextInstance;
  const result = solveLayout(
    compileSchema(schema),
    root,
    {
      previous: indexReadings(loaded.readings),
      context: loaded.state.context,
      keys: loaded.state.memory.keys,
      whole: new Set(),
      shuffle: (values) => [...values],
    },
    () => nextInstance++,
    new Map(),
    new Map(),
  );
  expect(result.error).toBeUndefined();
  const nested = result.projection.readings.get('/outer/0/inner/0')?.instance;
  const sibling = result.projection.readings.get('/outer/1')?.instance;
  expect(nested).toEqual(expect.any(Number));
  expect(sibling).toEqual(expect.any(Number));
  if (nested === undefined || sibling === undefined)
    throw new Error('Expected both entering instances');
  expect(nested).toBeLessThan(sibling);
});
