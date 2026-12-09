import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('mutually selected defaults take turns', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES },
      b: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './b !== "X"' },
        properties: { a: { default: 'A' } },
      },
      {
        controls: { active: './a !== "Y"' },
        properties: { b: { default: 'B' } },
      },
    ],
  };
  expect(play(schema, {}).readings.get('')?.output).toEqual({ a: 'A', b: 'B' });
});

it('a default selector sees the solved derived intermediary', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES, default: 10 },
      d: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../a !== undefined ? ../a * 2 : undefined' },
      },
      b: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './d !== 20' },
        properties: { b: { default: 'WRONG' } },
      },
      {
        controls: { active: './d === 20' },
        properties: { b: { default: 'RIGHT' } },
      },
    ],
  };
  expect(play(schema, {}).readings.get('')?.output).toEqual({
    a: 10,
    d: 20,
    b: 'RIGHT',
  });
});

it('an equal container write leaves a deliberately cleared formula absent', () => {
  const schema = {
    type: 'object',
    properties: {
      unitPrice: { type: JSON_VALUE_TYPES, default: 50 },
      line: {
        properties: {
          qty: { type: JSON_VALUE_TYPES, default: 1 },
          fee: {
            type: JSON_VALUE_TYPES,
            controls: { derived: '../../unitPrice * 0.1' },
          },
        },
      },
    },
  };
  const result = play(
    schema,
    {},
    { path: '/line/fee', value: undefined },
    { path: '/line', value: { qty: 1 } },
  );
  expect(result.readings.get('/line')?.output).toEqual({ qty: 1 });
  expect(result.calls).toEqual([]);
});

it('a caller batch keeps a written inactive child', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        properties: {
          open: { type: JSON_VALUE_TYPES, default: false },
          secret: {
            type: JSON_VALUE_TYPES,
            controls: { active: '../open === true' },
          },
        },
      },
    },
  };
  const result = play(
    schema,
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/box/secret', value: 'KEPT' },
        { path: '/box', value: { open: true } },
      ],
    },
  );
  expect(result.readings.get('/box')?.output).toEqual({
    open: true,
    secret: 'KEPT',
  });
});

it('item positions order writes and identify whole-array replacements', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: {
        items: {
          properties: {
            v: {
              type: JSON_VALUE_TYPES,
              controls: { injectTo: 'x => ({"../../../win": x})' },
            },
          },
        },
      },
      win: { type: JSON_VALUE_TYPES },
    },
  };
  const written = play(
    schema,
    { rows: [] },
    {
      path: '/rows',
      value: [{ v: 'A' }, { v: 'B' }],
    },
  );
  expect(written.calls.map(({ value }) => value)).toEqual(['A', 'B']);
  expect(written.readings.get('/win')?.output).toBe('B');
  const replaced = step(schema, written.state, {
    path: '/rows',
    value: [{ v: 'B' }],
  });
  expect(replaced.readings.get('/rows/0/v')?.instance).toBe(
    written.readings.get('/rows/0/v')?.instance,
  );
  expect(replaced.readings.get('/rows/0/v')?.instance).not.toBe(
    written.readings.get('/rows/1/v')?.instance,
  );
});

it('reloading preserves the winner of an earlier collision', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../t": "A"})' },
      },
      b: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === 1 ? ({"../t": "B"}) : ({})' },
      },
      t: { type: JSON_VALUE_TYPES },
    },
  };
  const written = play(schema, {}, { path: '', value: { a: 1, b: 1 } });
  expect(written.readings.get('/t')?.output).toBe('B');
  const result = step(schema, written.state, { path: '/b', value: 2 });
  expect(result.readings.get('/t')?.output).toBe('B');
  const reloaded = play(schema, result.readings.get('')?.output);
  expect(reloaded.readings.get('/t')?.output).toBe('B');
  expect(reloaded.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/a', 1],
    ['/b', 2],
  ]);
});

it('an inactive source write restarts the exclusive gate loop', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES, controls: { active: '../b === undefined' } },
      b: { type: JSON_VALUE_TYPES, controls: { active: '../a === undefined' } },
    },
  };
  expect(
    play(schema, { b: 1 }, { path: '/a', value: 1 }).readings.get('')?.output,
  ).toEqual({ a: 1 });
});

it('an injection can override the just-computed value', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: JSON_VALUE_TYPES,
        default: 1,
        controls: { injectTo: 'v => v === 2 ? ({"../d": 999}) : ({})' },
      },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 10' } },
    },
  };
  const result = play(schema, {}, { path: '/x', value: 2 });
  expect(result.readings.get('/d')).toMatchObject({
    keptSource: 999,
    output: 999,
  });
});

it('a loop begins with its held values', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../b !== undefined ? ../b : 1' },
      },
      b: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../a !== undefined ? ../a : 2' },
      },
    },
  };
  expect(play(schema, { a: 99, b: 99 }).readings.get('')?.output).toEqual({
    a: 99,
    b: 99,
  });
});

it('writing the same hidden source retains it without another handler call', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: JSON_VALUE_TYPES, default: false },
      h: { type: JSON_VALUE_TYPES, controls: { active: '../show === true' } },
      trig: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../h": 1})' },
      },
    },
  };
  const result = play(schema, { h: 1 }, { path: '/trig', value: 1 });
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/trig', 1],
  ]);
  expect(result.readings.get('/h')).toMatchObject({
    output: undefined,
    keptSource: 1,
  });
});

it('a derived object supplies its descendants', () => {
  const schema = {
    type: 'object',
    properties: {
      rate: { type: JSON_VALUE_TYPES, default: 2 },
      obj: {
        type: 'object',
        controls: { derived: '({ a: ../rate * 10 })' },
        properties: { a: { type: JSON_VALUE_TYPES } },
      },
    },
  };
  const result = play(schema, {});
  expect(result.readings.get('/obj')).toMatchObject({
    output: { a: 20 },
    value: { a: 20 },
  });
  expect(result.readings.get('/obj/a')).toMatchObject({
    keptSource: 20,
    output: 20,
  });
});

it('attaching a rule fires on an unchanged field', () => {
  const schema = {
    type: 'object',
    properties: {
      lock: { type: JSON_VALUE_TYPES, default: false },
      n: { type: JSON_VALUE_TYPES, default: 5 },
      out: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './lock === true' },
        properties: { n: { controls: { injectTo: 'v => ({"../out": v})' } } },
      },
    ],
  };
  const result = play(schema, {}, { path: '/lock', value: true });
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/n', 5],
  ]);
  expect(result.readings.get('/out')?.output).toBe(5);
});

it('a handler sees both load absence and a later default', () => {
  for (const overwrite of [false, true]) {
    const schema = {
      type: 'object',
      properties: {
        s1: {
          type: JSON_VALUE_TYPES,
          default: true,
          controls: { injectTo: 'v => ({"../gate": true})' },
        },
        gate: { type: JSON_VALUE_TYPES },
        p: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: (value: unknown) =>
              value === undefined || overwrite
                ? { '../err': value === undefined }
                : {},
          },
        },
        err: { type: JSON_VALUE_TYPES },
      },
      allOf: [
        {
          controls: { active: './gate === true' },
          properties: { p: { default: 'DEF' } },
        },
      ],
    };
    const result = play(schema, {});
    expect(
      result.calls
        .filter(({ path }) => path === '/p')
        .map(({ value }) => value),
    ).toEqual([undefined, 'DEF']);
    expect(result.readings.get('/p')?.output).toBe('DEF');
    expect(result.readings.get('/err')?.output).toBe(!overwrite);
  }
});

it('a stable newly attached rule uses the previous layer as baseline', () => {
  const schema = {
    type: 'object',
    properties: {
      lock: { type: JSON_VALUE_TYPES, default: false },
      n: { type: JSON_VALUE_TYPES, default: 5 },
      out: { type: JSON_VALUE_TYPES },
      cursor: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo: 'v => v >= 0 && v < 65 ? ({"../cursor": v + 1}) : ({})',
        },
      },
    },
    allOf: [
      {
        controls: { active: './lock === true' },
        properties: { n: { controls: { injectTo: 'v => ({"../out": v})' } } },
      },
    ],
  };
  const result = play(
    schema,
    {},
    {
      path: '',
      value: { lock: true, cursor: 0 },
      merge: true,
    },
  );
  expect(result.calls.filter(({ path }) => path === '/n')).toHaveLength(1);
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/cursor']);
  expect(result.readings.get('/out')?.output).toBeUndefined();
});

it('the ancestor compares after an earlier child write', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === 1 ? ({"../box/a": 99}) : ({})' },
      },
      y: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === 1 ? ({"../box": {b: 1}}) : ({})' },
      },
      box: {
        properties: {
          a: { type: JSON_VALUE_TYPES },
          b: { type: JSON_VALUE_TYPES, default: 1 },
        },
      },
    },
  };
  const result = play(
    schema,
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/x', value: 1 },
        { path: '/y', value: 1 },
      ],
    },
  );
  expect(result.readings.get('/box')?.output).toEqual({ b: 1 });
});

it('the second write compares with the first write', () => {
  const result = play(
    {
      type: 'object',
      properties: { a: { type: JSON_VALUE_TYPES, default: 1 } },
    },
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/a', value: 2 },
        { path: '/a', value: 1 },
      ],
    },
  );
  expect(result.readings.get('/a')?.output).toBe(1);
});
