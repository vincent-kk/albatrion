import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('recomputes a caller override when its dependency changes in the same operation', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: JSON_VALUE_TYPES },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 10' } },
    },
  };
  const loaded = play(schema, { x: 1 });
  const writes = [
    { path: '/x', value: 2 },
    { path: '/d', value: 999 },
  ];
  const batch = step(schema, loaded.state, { kind: 'batch', writes });
  const separate = play(schema, { x: 1 }, ...writes);
  const whole = step(schema, loaded.state, {
    path: '',
    value: { x: 2, d: 999 },
  });
  expect(whole.readings.get('')?.output).toEqual({ x: 2, d: 20 });
  expect(batch.readings.get('')?.output).toEqual({ x: 2, d: 999 });
  expect(separate.readings.get('')?.output).toEqual({ x: 2, d: 999 });
});

it('omission uses the last solved liveness within one write; a batch reads like its sequence', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: JSON_VALUE_TYPES },
      obj: {
        controls: { active: '../show === true' },
        properties: {
          a: { type: JSON_VALUE_TYPES },
          b: { type: JSON_VALUE_TYPES },
        },
      },
    },
  };
  const value = { show: false, obj: { b: 999 } };
  const writes = [
    { path: '/show', value: true },
    { path: '/obj', value: { a: 1 } },
  ];
  const loaded = play(schema, value);
  const whole = step(schema, loaded.state, {
    path: '',
    value: { show: true, obj: { a: 1 } },
    merge: true,
  });
  expect(whole.readings.get('/obj')?.output).toEqual({ a: 1, b: 999 });
  const batch = step(schema, loaded.state, { kind: 'batch', writes });
  expect(batch.readings.get('/obj')?.output).toEqual({ a: 1 });
  expect(play(schema, value, ...writes).readings.get('/obj')?.output).toEqual({
    a: 1,
  });
});

it('mode and quota defaults are both given', () => {
  const schema = {
    type: 'object',
    properties: {
      mode: { type: JSON_VALUE_TYPES, default: 'pro' },
      quota: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './mode !== "free"' },
        properties: { quota: { default: 100 } },
      },
    ],
  };
  expect(play(schema, {}).readings.get('')?.output).toEqual({
    mode: 'pro',
    quota: 100,
  });
});

it('later selection alone does not turn an already live field into a default candidate', () => {
  const schema = {
    type: 'object',
    properties: {
      mode: { type: JSON_VALUE_TYPES },
      quota: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './mode === "pro"' },
        properties: { quota: { default: 100 } },
      },
    ],
  };
  const result = play(schema, {}, { path: '/mode', value: 'pro' });
  expect(result.state.memory.marks.size).toBe(0);
  expect(result.readings.get('/quota')?.output).toBeUndefined();
  expect(play(schema, { mode: 'pro' }).readings.get('/quota')?.output).toBe(
    100,
  );
});

it('two compatible defaults make progress in document order', () => {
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

it('overwriting a container recalculates its cleared formula', () => {
  const schema = {
    type: 'object',
    properties: {
      unitPrice: { type: JSON_VALUE_TYPES, default: 50 },
      clearLine: { type: JSON_VALUE_TYPES, default: false },
      line: {
        properties: {
          qty: { type: JSON_VALUE_TYPES, default: 1 },
          ConstantFee: {
            type: JSON_VALUE_TYPES,
            controls: { derived: '../../unitPrice * 0.1' },
          },
        },
      },
    },
  };
  const result = play(schema, {}, { path: '/line', value: { qty: 2 } });
  expect(result.readings.get('/line')?.output).toEqual({
    qty: 2,
    ConstantFee: 5,
  });
});

it('a whole injection supersedes an earlier emission to its inactive child', () => {
  const schema = {
    type: 'object',
    properties: {
      go: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo:
            'v => v ? ({"../box/secret": "LOW_PRIORITY_WINS", "../box": {open: true}}) : ({})',
        },
      },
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
  const result = play(schema, {}, { path: '/go', value: true });
  expect(result.readings.get('/box')?.output).toEqual({ open: true });
  expect(result.readings.get('/box/secret')?.keptSource).toBeUndefined();
});

it('an appearance is compared with the previous Solve', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: JSON_VALUE_TYPES, default: false },
      x: { type: JSON_VALUE_TYPES, default: 5 },
      d: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../show === true', derived: '../x * 10' },
      },
      overrideTrigger: {
        type: JSON_VALUE_TYPES,
        controls: {
          active: '../show === true',
          injectTo: 'v => ({"../d": 999})',
        },
      },
    },
  };
  const loaded = play(schema, {});
  const whole = step(schema, loaded.state, {
    path: '',
    value: { show: true, overrideTrigger: true },
    merge: true,
  });
  expect(whole.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/overrideTrigger', true],
  ]);
  expect(whole.readings.get('/d')?.output).toBe(999);
  const result = step(schema, loaded.state, {
    kind: 'batch',
    writes: [
      { path: '/show', value: true },
      { path: '/overrideTrigger', value: true },
    ],
  });
  expect(result.readings.get('/d')?.output).toBe(999);
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/overrideTrigger', undefined],
    ['/overrideTrigger', true],
  ]);
});

it('later document-order injection wins', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../t": "A"})' },
      },
      b: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../t": "B"})' },
      },
      t: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(
    schema,
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/a', value: 1 },
        { path: '/b', value: 1 },
      ],
    },
  );
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/a', 1],
    ['/b', 1],
  ]);
  expect(result.readings.get('/t')?.output).toBe('B');
});

it('depth precedes the order that selects a default', () => {
  const schema = {
    type: 'object',
    properties: {
      obj: {
        properties: {
          a: { type: JSON_VALUE_TYPES },
          b: { type: JSON_VALUE_TYPES, default: 20 },
        },
      },
    },
    allOf: [
      {
        controls: { active: true },
        properties: { obj: { default: { a: 1 } } },
      },
    ],
  };
  expect(play(schema, {}).readings.get('/obj')?.output).toEqual({
    a: 1,
    b: 20,
  });
});

it('a child write creates an object and blocks its own default', () => {
  const schema = {
    type: 'object',
    properties: {
      obj: {
        default: { a: 1, b: 2 },
        properties: {
          a: { type: JSON_VALUE_TYPES },
          b: { type: JSON_VALUE_TYPES },
        },
      },
    },
  };
  const result = step(schema, undefined, { path: '/obj/a', value: 99 });
  expect(result.readings.get('/obj')).toMatchObject({
    keptSource: {},
    output: { a: 99 },
  });
  expect(
    play(
      {
        type: 'object',
        properties: { obj: { properties: { a: { type: JSON_VALUE_TYPES } } } },
      },
      {},
    ).readings.get('/obj')?.output,
  ).toBeUndefined();
  expect(play(schema, { obj: {} }).readings.get('/obj')?.output).toEqual({
    a: 1,
    b: 2,
  });
  expect(play(schema, { obj: { a: 99 } }).readings.get('/obj')?.output).toEqual(
    { a: 99, b: 2 },
  );
});

it('a hide commit retires the default mark', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: JSON_VALUE_TYPES, default: true },
      note: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../show === true' },
        default: 'HI',
      },
    },
  };
  const cleared = play(schema, {}, { path: '/note', value: undefined });
  const hidden = step(schema, cleared.state, { path: '/show', value: false });
  const shown = step(schema, hidden.state, { path: '/show', value: true });
  expect(hidden.state.memory.marks.size).toBe(1);
  expect(shown.readings.get('/note')?.output).toBe('HI');
  expect(shown.readings.get('/note')?.instance).not.toBe(
    hidden.readings.get('/note')?.instance,
  );
});

it('a transient inactive value does not replace the kept source', () => {
  const schema = {
    type: 'object',
    properties: {
      k: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === "tmp" ? ({"../k": "end"}) : ({})' },
      },
      sec: {
        type: JSON_VALUE_TYPES,
        default: 'D1',
        controls: { active: '../k === "tmp"', inactiveValue: 'LEFT' },
      },
    },
  };
  const loaded = play(schema, {});
  const result = step(schema, loaded.state, { path: '/k', value: 'tmp' });
  expect(result.readings.get('')?.output).toEqual({ k: 'end' });
  expect(result.readings.get('/sec')).toMatchObject({
    isLive: false,
    keptSource: undefined,
  });
  expect(result.state.memory.marks.size).toBe(0);
});

it('writing a province keeps a previously written state', () => {
  const schema = {
    type: 'object',
    properties: {
      country: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo:
            'c => c === "US" ? ({"../state": "CA"}) : ({"../prov": "ON"})',
        },
      },
      state: { type: JSON_VALUE_TYPES },
      prov: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(
    schema,
    {},
    { path: '/country', value: 'US' },
    { path: '/country', value: 'CA' },
  );
  expect(result.readings.get('')?.output).toEqual({
    country: 'CA',
    state: 'CA',
    prov: 'ON',
  });
});

it('same-output writes leave edited targets and handler calls alone', () => {
  for (const example of [
    { initial: 'book', automatic: 'gen', manual: 'sci-fi' },
    { initial: 1, automatic: 1, manual: 2 },
  ]) {
    const schema = {
      type: 'object',
      properties: {
        x: {
          type: JSON_VALUE_TYPES,
          default: example.initial,
          controls: { injectTo: () => ({ '../y': example.automatic }) },
        },
        y: { type: JSON_VALUE_TYPES },
      },
    };
    const result = play(
      schema,
      {},
      { path: '/y', value: example.manual },
      { path: '/x', value: example.initial },
    );
    expect(result.readings.get('/y')?.output).toBe(example.manual);
    expect(result.calls).toEqual([]);
  }
});

it('a handler observes its own already-selected default', () => {
  const schema = {
    type: 'object',
    properties: {
      country: {
        type: JSON_VALUE_TYPES,
        default: 'KR',
        controls: {
          injectTo:
            'v => v === "KR" ? ({"../cur": "KRW"}) : ({"../err": true})',
        },
      },
      cur: { type: JSON_VALUE_TYPES },
      err: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(schema, {});
  expect(result.readings.get('')?.output).toEqual({
    country: 'KR',
    cur: 'KRW',
  });
  expect(result.calls.map(({ value }) => value)).toEqual(['KR']);
});
