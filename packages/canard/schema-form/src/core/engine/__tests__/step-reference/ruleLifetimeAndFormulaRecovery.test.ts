import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('recomputes a formula after sixty-five independent defaults without a reaction charge', () => {
  const properties = Object.fromEntries(
    Array.from({ length: 65 }, (_, index) => [
      'p' + index,
      { type: 'number', default: 1 },
    ]),
  );
  const result = play(
    {
      type: 'object',
      properties: {
        inputs: { type: 'object', properties },
        d: {
          type: 'number',
          controls: { derived: 'Object.keys(../inputs ?? {}).length' },
        },
      },
    },
    {},
  );
  expect(result.error).toBeUndefined();
  expect(result.failures).toBeUndefined();
  expect(result.readings.get('/d')?.output).toBe(65);
});

it('lineage does not charge a different declaration', () => {
  const properties = Object.fromEntries(
    Array.from({ length: 65 }, (_, index) => [
      'a' + (index + 1),
      {
        items: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: (v: unknown) =>
              typeof v !== 'number'
                ? {}
                : index === 64
                  ? { '../../done': v }
                  : { ['../../a' + (index + 2)]: [v + 1] },
          },
        },
      },
    ]),
  );
  const result = play(
    {
      type: 'object',
      properties: { ...properties, done: { type: JSON_VALUE_TYPES } },
    },
    { a1: [] },
    { path: '/a1', value: [1] },
  );
  expect(result.error).toBeUndefined();
  expect(result.calls).toHaveLength(65);
  expect(result.readings.get('/done')?.output).toBe(65);
});

it('gate reattachment continues the existing budget', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: JSON_VALUE_TYPES, default: 0 } },
    allOf: [
      {
        controls: { active: './a % 2 === 0' },
        properties: { a: { controls: { injectTo: 'v => ({"../a": v + 1})' } } },
      },
      {
        controls: { active: './a % 2 !== 0' },
        properties: { a: { controls: { injectTo: 'v => ({"../a": v + 1})' } } },
      },
    ],
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.calls.map(({ value }) => value)).toEqual([0]);
  expect(loaded.readings.get('/a')?.output).toBe(0);
  const result = step(schema, loaded.state, { path: '/a', value: 1 });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/a']);
  expect(result.calls).toHaveLength(128);
  expect(result.readings.get('/a')?.keptSource).toBe(1);
});

it('a caller write to a stale formula is recomputed', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: JSON_VALUE_TYPES, default: 1 },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 10' } },
    },
  };
  const loaded = play(schema, {});
  const equal = step(schema, loaded.state, {
    path: '',
    value: { x: 2, d: 10 },
  });
  expect(equal.readings.get('/d')?.output).toBe(20);
  const written = step(schema, loaded.state, {
    path: '',
    value: { x: 2, d: 999 },
  });
  expect(written.readings.get('/d')?.output).toBe(20);
});

it('self-typing can converge without rewriting its input', () => {
  const schema = {
    type: 'object',
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        controls: { active: './p === "ok"' },
        properties: { p: { type: 'string' } },
      },
    ],
  };
  const result = play(schema, { p: 'hi' }, { path: '/p', value: 'ok' });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    types: ['string'],
    keptSource: 'ok',
    output: 'ok',
  });
});

it('an intermediate field can leave a live audit write', () => {
  const schema = {
    type: 'object',
    properties: {
      go: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === 1 ? ({"../go": 2}) : ({})' },
      },
      tmp: {
        type: JSON_VALUE_TYPES,
        default: 'X',
        controls: { active: '../go === 1', injectTo: 'v => ({"../audit": v})' },
      },
      audit: { type: JSON_VALUE_TYPES },
    },
  };
  const loaded = play(schema, { go: 0 });
  const result = step(schema, loaded.state, { path: '/go', value: 1 });
  expect(result.readings.get('')?.output).toEqual({ go: 2, audit: 'X' });
  expect(result.readings.get('/tmp')?.keptSource).toBeUndefined();
});

it('keeps the caller source and old memory when indirect typing fails', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      copy: { type: JSON_VALUE_TYPES, controls: { derived: '../p' } },
    },
    allOf: [
      {
        controls: { active: './copy === "42"' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const loaded = play(schema, { p: 'hi' });
  const result = step(schema, loaded.state, { path: '/p', value: '42' });
  expect(result.error?.kind).toBe('solve');
  expect(result.readings.get('/p')).toMatchObject({
    output: '42',
    keptSource: '42',
    types: ['string', 'number'],
  });
  expect(result.readings.get('/copy')?.keptSource).toBe('hi');
  expect(result.state.memory).toEqual(loaded.state.memory);
});

it('keeps supplied derived values through defaults and recomputes after a caller edit', () => {
  const schema = {
    type: 'object',
    properties: {
      qty: { type: JSON_VALUE_TYPES, default: 2 },
      price: { type: JSON_VALUE_TYPES, default: 50 },
      total: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../qty * ../price' },
      },
    },
  };
  const direct = step(schema, undefined, {
    kind: 'load',
    value: { qty: 2, price: 50, total: 0 },
  });
  const filled = step(schema, undefined, { kind: 'load', value: { total: 0 } });
  expect(direct.readings.get('/total')?.output).toBe(0);
  expect(filled.readings.get('')?.output).toEqual({
    qty: 2,
    price: 50,
    total: 0,
  });
  const edited = step(schema, filled.state, { path: '/qty', value: 3 });
  expect(edited.readings.get('/total')?.output).toBe(150);
});
