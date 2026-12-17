import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { isRecord } from './isRecord';
import { playReload } from './playReload';
import { step } from './step';
import type { HandlerContext, Schema } from './types';

it('refills country and keeps the saved city even when the handler runs', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      country: {
        type: JSON_VALUE_TYPES,
        default: 'KR',
        controls: {
          injectTo: (country: unknown) => ({
            '../city': country === 'KR' ? 'Seoul' : 'Tokyo',
          }),
        },
      },
      city: { type: JSON_VALUE_TYPES },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/city', value: 'Busan' },
    { path: '/country', value: undefined },
  ]);
  expect(run.saved).toEqual({ city: 'Tokyo' });
  expect(run.reloaded).toEqual({ city: 'Tokyo', country: 'KR' });
  expect(run.calls).toEqual([['/country', 'KR']]);
});

it('refills quantity and keeps a manually set total', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      qty: { type: 'number', default: 1 },
      price: { type: 'number' },
      total: {
        type: 'number',
        controls: { derived: '(../qty ?? 0) * (../price ?? 0)' },
      },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: { price: 10 } },
    { path: '/total', value: 99 },
    { path: '/qty', value: undefined },
    { path: '/total', value: 50 },
  ]);
  expect(run.saved).toEqual({ price: 10, total: 50 });
  expect(run.reloaded).toEqual({ price: 10, qty: 1, total: 50 });
});

it('keeps a saved output when a default attaches the handler again', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      lock: { type: JSON_VALUE_TYPES, default: true },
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
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/out', value: 7 },
    { path: '/lock', value: undefined },
  ]);
  expect(run.saved).toEqual({ n: 5, out: 7 });
  expect(run.reloaded).toEqual({ lock: true, n: 5, out: 7 });
  expect(run.calls).toEqual([['/n', 5]]);
});

it('refills quantity and price and preserves the saved row and grand totals', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      currency: { type: 'string', default: 'USD' },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            price: { type: 'number' },
            qty: {
              type: 'number',
              default: 1,
              controls: { injectTo: 'v => ({"../touched": v})' },
            },
            touched: { type: JSON_VALUE_TYPES },
            lineTotal: {
              type: 'number',
              controls: { derived: '(../qty ?? 0) * (../price ?? 0)' },
            },
          },
          allOf: [
            {
              controls: { active: '../../currency === "KRW"' },
              properties: { price: { default: 1000 } },
            },
            {
              controls: { active: '../../currency !== "KRW"' },
              properties: { price: { default: 10 } },
            },
          ],
        },
      },
      grand: {
        type: 'number',
        controls: {
          derived:
            '(../rows ?? []).reduce((s, r) => s + (r?.lineTotal ?? 0), 0)',
        },
      },
    },
  };
  const run = playReload(schema, [
    {
      kind: 'load',
      value: { rows: [{ price: 5, lineTotal: 999 }, {}, { qty: 2 }] },
    },
    { kind: 'push', path: '/rows', value: undefined },
    { path: '/currency', value: 'KRW' },
    { kind: 'push', path: '/rows', value: {} },
    { path: '/rows/0/price', value: undefined },
    { kind: 'remove', path: '/rows', index: 1 },
    { path: '/rows', value: [{ price: 1 }, { qty: 3 }] },
  ]);
  expect(run.saved).toEqual({
    currency: 'KRW',
    grand: 0,
    rows: [
      { lineTotal: 0, price: 1 },
      { lineTotal: 0, qty: 3, touched: 3 },
    ],
  });
  expect(run.reloaded).toEqual({
    currency: 'KRW',
    grand: 0,
    rows: [
      { lineTotal: 0, price: 1, qty: 1, touched: 1 },
      { lineTotal: 0, price: 1000, qty: 3, touched: 3 },
    ],
  });
});

it('commits defaults despite a handler trying to increment its own initial value', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean', default: true },
      n: {
        type: 'number',
        default: 0,
        controls: {
          injectTo: (value: unknown, { rootValue }: HandlerContext) =>
            isRecord(rootValue) &&
            rootValue.on === true &&
            typeof value === 'number'
              ? { '../n': value + 1 }
              : undefined,
        },
      },
      m: { type: 'string', default: 'M' },
    },
  };
  const initial = playReload(schema, [{ kind: 'load', value: {} }]);
  expect(initial.saved).toEqual({ on: true, n: 0, m: 'M' });
  expect(initial.reloaded).toEqual(initial.saved);
  expect(initial.calls).toEqual([['/n', 0]]);
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/on', value: false },
    { path: '/m', value: 'x' },
  ]);
  expect(run.saved).toEqual({ on: false, n: 0, m: 'x' });
  expect(run.reloaded).toEqual(run.saved);
  expect(run.calls).toEqual([['/n', 0]]);
});

it('retains the first Solve error and reloads its displayed values as supplied data', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'number',
        controls: { derived: '../on === true ? (../b ?? 0) + 1 : 0' },
      },
      b: {
        type: 'number',
        controls: { derived: '../on === true ? (../a ?? 0) + 1 : 0' },
      },
      m: { type: 'string', default: 'M' },
    },
  };
  const failed = step(schema, undefined, { kind: 'load', value: { on: true } });
  expect(failed.error?.kind).toBe('solve');
  const displayed = failed.readings.get('')?.output;
  expect(displayed).toEqual({ on: true, a: 127, b: 128 });
  const fresh = step(schema, undefined, { kind: 'load', value: displayed });
  expect(fresh.error).toBeUndefined();
  expect(fresh.readings.get('')?.output).toEqual({
    on: true,
    a: 127,
    b: 128,
    m: 'M',
  });
  const off = step(schema, failed.state, { path: '/on', value: false });
  expect(off.error).toBeUndefined();
  const saved = step(schema, off.state, { path: '/a', value: 3 });
  expect(saved.error).toBeUndefined();
  expect(saved.readings.get('')?.output).toEqual({
    on: false,
    a: 3,
    b: 0,
    m: 'M',
  });
  const again = step(schema, undefined, {
    kind: 'load',
    value: saved.readings.get('')?.output,
  });
  expect(again.error).toBeUndefined();
  expect(again.readings.get('')?.output).toEqual(
    saved.readings.get('')?.output,
  );
});
