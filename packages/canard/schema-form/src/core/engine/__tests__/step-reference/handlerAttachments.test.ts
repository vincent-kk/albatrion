import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

it('calls all attached declarations of a field and merges their writes by text order', () => {
  const schema = {
    type: 'object',
    properties: {
      gate: { type: JSON_VALUE_TYPES },
      a: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../base": v, "../winner": "base"})' },
      },
      base: { type: JSON_VALUE_TYPES },
      first: { type: JSON_VALUE_TYPES },
      last: { type: JSON_VALUE_TYPES },
      winner: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './gate' },
        properties: {
          a: {
            controls: {
              injectTo: 'v => ({"../first": v, "../winner": "first"})',
            },
          },
        },
      },
      {
        controls: { active: './gate' },
        properties: {
          a: {
            controls: {
              injectTo: 'v => ({"../last": v, "../winner": "last"})',
            },
          },
        },
      },
    ],
  };
  const load = {
    kind: 'load',
    value: { gate: true, a: 0 },
  } satisfies Parameters<typeof step>[2];
  const loaded = step(schema, undefined, load);
  expect(loaded.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/a', 0],
    ['/a', 0],
    ['/a', 0],
  ]);
  expect(loaded.readings.get('')?.output).toEqual({
    gate: true,
    a: 0,
    base: 0,
    first: 0,
    last: 0,
    winner: 'last',
  });
  const result = step(schema, loaded.state, { path: '/a', value: 7 });
  expect(result.readings.get('')?.output).toEqual({
    gate: true,
    a: 7,
    base: 7,
    first: 7,
    last: 7,
    winner: 'last',
  });
  const [base, first, last] = result.calls;
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/a', 7],
    ['/a', 7],
    ['/a', 7],
  ]);
  const detached = step(schema, result.state, { path: '/gate', value: false });
  expect(detached.calls).toEqual([]);
  const reattached = step(schema, detached.state, {
    path: '/gate',
    value: true,
  });
  expect(reattached.calls.map(({ declaration }) => declaration)).toEqual([
    first.declaration,
    last.declaration,
  ]);
  expect(base.declaration).not.toBe(first.declaration);
});
