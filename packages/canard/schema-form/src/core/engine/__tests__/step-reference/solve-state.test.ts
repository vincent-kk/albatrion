import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('advances the derived key before an injection from a defaulted dependency', () => {
  const schema = {
    type: 'object',
    properties: {
      d: {
        type: JSON_VALUE_TYPES,
        default: 1,
        controls: { injectTo: 'v => ({"../p": 999})' },
      },
      p: { type: JSON_VALUE_TYPES, controls: { derived: '../d' } },
    },
  };
  const loaded = step(schema, undefined, { kind: 'load', value: { p: 9 } });
  expect(loaded.readings.get('/p')?.output).toBe(9);
  expect(loaded.calls.map(({ value }) => value)).toEqual([1]);
  const calculated = step(schema, undefined, { kind: 'load', value: {} });
  expect(calculated.readings.get('/p')?.output).toBe(999);
  expect(calculated.calls.map(({ value }) => value)).toEqual([1]);
});

it('recomputes an appearing derived child after a whole write', () => {
  const schema = {
    type: 'object',
    properties: {
      o: {
        properties: {
          open: { type: JSON_VALUE_TYPES },
          child: {
            type: JSON_VALUE_TYPES,
            controls: { active: '../open === true', derived: '1' },
          },
        },
      },
    },
  };
  const result = play(
    schema,
    { o: { open: false } },
    {
      kind: 'batch',
      writes: [
        { path: '/o/child', value: 99 },
        { path: '/o', value: { open: true } },
      ],
    },
  );
  expect(result.readings.get('/o/child')?.output).toBe(1);
});

it('reports independent Solve failures consistently under compatible-order permutations', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../start ? 1 - ../a : 0' },
      },
      b: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../start ? 1 - ../b : 0' },
      },
      c: { type: JSON_VALUE_TYPES, controls: { derived: '../start ? 3 : 4' } },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../c * 2' } },
      start: { type: JSON_VALUE_TYPES },
    },
  };
  const initial = play(schema, { start: false });
  const operation = { path: '/start', value: true };
  const result = step(schema, initial.state, operation);
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/a', '/b']);
  expect(result.readings.get('/d')).toMatchObject({ keptSource: 8, output: 6 });
  for (const seed of [2, 5, 28, 101])
    expect(step(schema, initial.state, operation, {}, seed)).toEqual(result);
});
