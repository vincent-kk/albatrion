import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('advances the derived key before an injection from a defaulted dependency', () => {
  const schema = {
    properties: {
      d: { default: 1, controls: { injectTo: 'v => ({"../p": 999})' } },
      p: { controls: { derived: '../d' } },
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
    properties: {
      o: {
        properties: {
          open: {},
          child: { controls: { active: '../open === true', derived: '1' } },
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
    properties: {
      a: { controls: { derived: '../start ? 1 - ../a : 0' } },
      b: { controls: { derived: '../start ? 1 - ../b : 0' } },
      c: { controls: { derived: '../start ? 3 : 4' } },
      d: { controls: { derived: '../c * 2' } },
      start: {},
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
