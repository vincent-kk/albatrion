import { expect, it } from 'vitest';

import { isRecord } from './isRecord';
import { playReload } from './playReload';
import type { HandlerContext, Schema } from './types';

it('preserves a manually chosen dependent select', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      country: {
        type: 'string',
        default: 'KR',
        controls: {
          injectTo: (country: unknown) => ({
            '../city': country === 'KR' ? 'Seoul' : 'Tokyo',
          }),
        },
      },
      city: { type: 'string' },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/city', value: 'Busan' },
    { path: '/country', value: 'JP' },
    { path: '/city', value: 'Osaka' },
  ]);
  expect(run.saved).toEqual({ country: 'JP', city: 'Osaka' });
  expect(run.reloaded).toEqual(run.saved);
});

it('preserves an edited computed total', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      qty: { type: 'number', default: 1 },
      unitPrice: { type: 'number', default: 100 },
      total: {
        type: 'number',
        controls: { derived: '(../qty ?? 0) * (../unitPrice ?? 0)' },
      },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: { qty: 2, unitPrice: 100 } },
    { path: '/total', value: 180 },
    { path: '', value: { qty: 2, unitPrice: 100, total: 150 } },
    { path: '/total', value: 180 },
  ]);
  expect(run.saved).toEqual({ qty: 2, unitPrice: 100, total: 180 });
  expect(run.reloaded).toEqual(run.saved);
});

it('preserves repeating-row overrides and the grand total', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        default: [],
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', default: 'item' },
            qty: { type: 'number', default: 1 },
            price: { type: 'number', default: 10 },
            lineTotal: {
              type: 'number',
              controls: { derived: '(../qty ?? 0) * (../price ?? 0)' },
            },
          },
        },
      },
      grandTotal: {
        type: 'number',
        controls: {
          derived:
            '(../rows ?? []).reduce((sum, r) => sum + (r?.lineTotal ?? 0), 0)',
        },
      },
    },
  };
  const run = playReload(schema, [
    {
      kind: 'load',
      value: {
        rows: [
          { name: 'A', qty: 2, price: 10 },
          { name: 'B', qty: 1, price: 50 },
        ],
      },
    },
    { path: '/rows/1/lineTotal', value: 40 },
    { kind: 'push', path: '/rows', value: { name: 'C', qty: 3, price: 5 } },
    { kind: 'remove', path: '/rows', index: 0 },
  ]);
  expect(run.saved).toEqual({
    grandTotal: 55,
    rows: [
      { name: 'B', qty: 1, price: 50, lineTotal: 40 },
      { name: 'C', qty: 3, price: 5, lineTotal: 15 },
    ],
  });
  expect(run.reloaded).toEqual(run.saved);
});

it('keeps a converted currency amount', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      currency: {
        type: 'string',
        default: 'USD',
        controls: {
          injectTo: (currency: unknown, ctx: HandlerContext) => {
            const amt = isRecord(ctx.rootValue)
              ? ctx.rootValue.amount
              : undefined;
            if (typeof amt !== 'number') return undefined;
            return {
              '../amount': currency === 'KRW' ? amt * 1400 : amt / 1400,
            };
          },
        },
      },
      amount: { type: 'number', default: 100 },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/amount', value: 100 },
    { path: '/currency', value: 'KRW' },
  ]);
  expect(run.saved).toEqual({ currency: 'KRW', amount: 140000 });
  expect(run.reloaded).toEqual(run.saved);
});

it('refills a cleared explanatory field on reload', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      reason: { type: 'string', default: 'price' },
      otherText: {
        type: 'string',
        default: 'Please specify',
        controls: {
          active: '../reason === "other"',
          unsetOnInactive: true,
        },
      },
    },
  };
  const run = playReload(schema, [
    { kind: 'load', value: {} },
    { path: '/reason', value: 'other' },
    { path: '/otherText', value: 'Missing dark mode' },
    { path: '/reason', value: 'price' },
    { path: '/reason', value: 'other' },
    { path: '/otherText', value: undefined },
  ]);
  expect(run.saved).toEqual({ reason: 'other' });
  expect(run.reloaded).toEqual({
    reason: 'other',
    otherText: 'Please specify',
  });
});
