import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('an ancestor replacement invalidates an unchanged tuple', () => {
  const schema = {
    properties: {
      o: { properties: { p: { controls: { derived: '1' } }, q: {} } },
    },
  };
  const start = play(schema, {}, { path: '/o/p', value: 9 });
  expect(
    step(schema, start.state, { path: '/o/q', value: 1 }).readings.get('/o/p')
      ?.output,
  ).toBe(9);
  expect(
    step(schema, start.state, {
      path: '/o',
      value: { p: 9, q: 1 },
    }).readings.get('/o/p')?.output,
  ).toBe(1);
});

it('the later write restores the original value', () => {
  const schema = {
    properties: {
      a: { controls: { injectTo: 'v => v ? ({"../t": 1}) : ({})' } },
      b: { controls: { injectTo: 'v => v ? ({"../t": 0}) : ({})' } },
      t: {},
    },
  };
  const result = play(
    schema,
    { t: 0 },
    {
      kind: 'batch',
      writes: [
        { path: '/a', value: true },
        { path: '/b', value: true },
      ],
    },
  );
  expect(result.readings.get('/t')?.output).toBe(0);
});

it('equal-valued new array items have distinct lifetimes', () => {
  const schema = { properties: { rows: { items: {} } } };
  const first = play(
    schema,
    { rows: [] },
    { kind: 'push', path: '/rows', value: 1 },
  );
  const removed = step(schema, first.state, {
    kind: 'remove',
    path: '/rows',
    index: 0,
  });
  const second = step(schema, removed.state, {
    kind: 'push',
    path: '/rows',
    value: 1,
  });
  const reloaded = play(schema, { rows: [1] });
  expect(first.readings.get('/rows')?.output).toEqual(
    second.readings.get('/rows')?.output,
  );
  expect(reloaded.readings.get('/rows')?.output).toEqual(
    second.readings.get('/rows')?.output,
  );
  expect(first.readings.get('/rows/0')?.instance).not.toBe(
    second.readings.get('/rows/0')?.instance,
  );
  expect(reloaded.readings.get('/rows/0')?.instance).not.toBe(
    second.readings.get('/rows/0')?.instance,
  );
});

it('reloading does not repeat an earlier whole write', () => {
  const schema = {
    properties: {
      n: { controls: { injectTo: 'v => ({"../o": {}})' } },
      on: {},
      o: { properties: { p: { controls: { active: '../../on' } }, q: {} } },
    },
  };
  const first = play(
    schema,
    { n: 0, on: false, o: { p: 9, q: 1 } },
    {
      path: '/n',
      value: 1,
    },
  );
  expect(first.readings.get('/o/p')?.keptSource).toBe(9);
  expect(first.readings.get('/o/q')?.keptSource).toBeUndefined();
  const shown = step(schema, first.state, { path: '/on', value: true });
  expect(shown.readings.get('/o')?.output).toEqual({ p: 9 });
  const reloaded = play(schema, { n: 1, on: true, o: { p: 9 } });
  expect(reloaded.readings.get('/o')?.output).toEqual({ p: 9 });
});

it('recomputes stale derived children in a direct batch or a whole parent write', () => {
  const schema = {
    properties: {
      o: {
        properties: {
          p: { controls: { derived: '../d' } },
          d: {},
        },
      },
    },
  };
  const start = play(schema, { o: { d: 0 } }, { path: '/o/p', value: 9 });
  const direct = step(schema, start.state, {
    kind: 'batch',
    writes: [
      { path: '/o/p', value: 8 },
      { path: '/o/d', value: 1 },
    ],
  });
  const whole = step(schema, start.state, {
    path: '/o',
    value: { p: 8, d: 1 },
  });
  expect(direct.readings.get('/o/p')?.output).toBe(1);
  expect(whole.readings.get('/o/p')?.output).toBe(1);
});

it('a self-typing gate converges when both readings are identical', () => {
  const schema = {
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        controls: { active: './p === 1' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const result = play(schema, { p: 1 });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    output: 1,
    keptSource: 1,
    types: ['number'],
  });
});
