import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('fills an array default before the defaults of its existing item fields', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: {
        default: [{ qty: 1 }],
        items: {
          properties: {
            qty: { type: JSON_VALUE_TYPES, default: 5 },
            price: { type: JSON_VALUE_TYPES, default: 10 },
          },
        },
      },
    },
  };
  for (const { data, rows } of [
    { data: {}, rows: [{ qty: 1, price: 10 }] },
    {
      data: { rows: [{ qty: 3 }, {}] },
      rows: [
        { qty: 3, price: 10 },
        { qty: 5, price: 10 },
      ],
    },
    { data: { rows: [] }, rows: [] },
    { data: { rows: [{}] }, rows: [{ qty: 1, price: 10 }] },
  ]) {
    const loaded = play(schema, data);
    expect(loaded.error).toBeUndefined();
    expect(loaded.readings.get('/rows')?.output).toEqual(
      rows.length === 0 ? undefined : rows,
    );
    expect(loaded.readings.get('/rows')?.keptSource).toEqual(rows);
  }
});

it('still defaults a newly pushed empty item after loading a list', () => {
  const schema = {
    type: 'object',
    properties: { rows: { items: { type: 'number', default: 1 } } },
  };
  const loaded = play(schema, { rows: [7] });
  expect(loaded.readings.get('/rows')?.output).toEqual([7]);
  const pushed = step(schema, loaded.state, {
    kind: 'push',
    path: '/rows',
    value: undefined,
  });
  expect(pushed.readings.get('/rows')?.output).toEqual([7, 1]);
});

it('protects zero length installed by data or an array default against whole and direct writes', () => {
  for (const rows of [
    { default: [7], items: { type: JSON_VALUE_TYPES } },
    { default: [], items: { type: JSON_VALUE_TYPES } },
  ]) {
    const schema = {
      type: 'object',
      properties: {
        rows,
        t: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({ "/rows": [1, 2], "/rows/0": 1 })' },
        },
      },
    };
    const supplied = play(schema, { t: true, rows: [] });
    expect(supplied.readings.get('/rows')?.output).toBeUndefined();
    expect(supplied.readings.get('/rows')?.keptSource).toEqual([]);
    expect(supplied.calls).toHaveLength(1);
    const filled = play(schema, { t: true });
    expect(filled.readings.get('/rows')?.keptSource).toEqual(rows.default);
  }
});

it('a shortened handler payload keeps the original list length and its unfilled positions', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: { items: { type: JSON_VALUE_TYPES } },
      t: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "/rows": [1] })' },
      },
    },
  };
  const loaded = play(schema, { t: true, rows: [undefined, 7, undefined] });
  expect(loaded.readings.get('/rows')?.output).toEqual([1, 7, null]);
  expect(loaded.readings.get('/rows/2')?.keptSource).toBeUndefined();
});

it('protects a nested list inside a compatible whole object write', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        properties: {
          rows: { items: { type: JSON_VALUE_TYPES } },
          fill: { type: JSON_VALUE_TYPES },
        },
      },
      t: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "/box": { rows: [1,2], fill: 7 } })' },
      },
    },
  };
  const loaded = play(schema, { t: true, box: { rows: [9] } });
  expect(loaded.readings.get('/box')?.output).toEqual({ rows: [9], fill: 7 });
});

it('applies an object default before the defaults of its empty fields', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        default: { x: 1 },
        properties: {
          x: { type: JSON_VALUE_TYPES, default: 5 },
          y: { type: JSON_VALUE_TYPES, default: 10 },
        },
      },
    },
  };
  expect(play(schema, { box: {} }).readings.get('/box')?.output).toEqual({
    x: 1,
    y: 10,
  });
  expect(play(schema, { box: { x: 9 } }).readings.get('/box')?.output).toEqual({
    x: 9,
    y: 10,
  });
});

it('permits a whole write to fill fixed tuple holes within the locked tail', () => {
  const schema = {
    type: 'object',
    properties: {
      tup: {
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'number' },
      },
      t: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "/tup": ["no", 2, 3] })' },
      },
    },
  };
  expect(
    play(schema, { t: 1, tup: ['z'] }).readings.get('/tup')?.output,
  ).toEqual(['z', 2]);
  expect(
    play(schema, { t: 1, tup: ['z', 9, 8, 7] }).readings.get('/tup')?.output,
  ).toEqual(['z', 9, 8, 7]);
});

it('a recomputed enclosing formula cannot extend its initialized descendant list', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        controls: {
          derived: '({ rows: ../go === true ? [1, 2] : [1] })',
        },
        properties: { rows: { default: [], items: { type: 'number' } } },
      },
      go: { type: JSON_VALUE_TYPES, default: true },
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({ go: true });
  expect(loaded.readings.get('/box/rows')?.keptSource).toEqual([]);
  const edited = step(schema, loaded.state, { path: '/go', value: false });
  expect(edited.readings.get('/box/rows')?.output).toEqual([1]);
});

it('a load handler fills fields of an existing item without adding the next item', () => {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo: 'v => ({ "/rows": [{ qty: 9, price: 10 }, { qty: 2 }] })',
        },
      },
      rows: {
        items: {
          properties: {
            qty: { type: JSON_VALUE_TYPES },
            price: { type: JSON_VALUE_TYPES },
          },
        },
      },
    },
  };
  const loaded = play(schema, { t: true, rows: [{ qty: 3 }] });
  expect(loaded.readings.get('/rows')?.output).toEqual([{ qty: 3, price: 10 }]);
});
