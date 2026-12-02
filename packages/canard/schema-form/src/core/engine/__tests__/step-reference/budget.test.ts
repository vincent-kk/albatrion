import { describe, expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

describe('rule reaction budgets', () => {
  it('80 independent items writing a shared field each have their own budget', () => {
    const schema = {
      type: 'object',
      properties: {
        rows: {
          items: {
            type: JSON_VALUE_TYPES,
            controls: { injectTo: 'v => ({"../../last": v})' },
          },
        },
        last: { type: JSON_VALUE_TYPES },
      },
    };
    const rows = Array.from({ length: 80 }, (_, index) => index + 1);
    const supplied = step(schema, undefined, { kind: 'load', value: { rows } });
    expect(supplied.error).toBeUndefined();
    expect(supplied.calls.map(({ value }) => value)).toEqual(rows);
    expect(supplied.readings.get('/last')?.output).toBe(80);
    const empty = step(schema, undefined, {
      kind: 'load',
      value: { rows: [] },
    });
    const result = step(schema, empty.state, { path: '/rows', value: rows });
    expect(result.error).toBeUndefined();
    expect(result.calls.map(({ value }) => value)).toEqual(rows);
    expect(result.readings.get('/last')?.output).toBe(80);
  });

  it('a chain of 80 declarations runs to its final field', () => {
    const properties = Object.fromEntries(
      Array.from({ length: 80 }, (_, index) => [
        'f' + (index + 1),
        {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: (value: unknown) =>
              typeof value === 'number' && index < 79
                ? { ['../f' + (index + 2)]: value + 1 }
                : {},
          },
        },
      ]),
    );
    const loaded = step({ type: 'object', properties }, undefined, {
      kind: 'load',
      value: {},
    });
    expect(loaded.calls).toHaveLength(80);
    expect(loaded.calls.every(({ value }) => value === undefined)).toBe(true);
    expect(loaded.readings.get('')?.output).toEqual({});
    const result = step({ type: 'object', properties }, loaded.state, {
      path: '/f1',
      value: 1,
    });
    expect(result.error).toBeUndefined();
    expect(result.calls).toHaveLength(80);
    expect(result.readings.get('/f80')?.output).toBe(80);
  });

  it('unbounded item creation exhausts its declaration lineage', () => {
    const schema = {
      type: 'object',
      properties: {
        rows: {
          items: {
            type: JSON_VALUE_TYPES,
            controls: {
              injectTo: (value: unknown) =>
                typeof value === 'number'
                  ? { ['../' + (value + 1)]: value + 1 }
                  : {},
            },
          },
        },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { rows: [] },
    });
    const result = step(schema, loaded.state, {
      kind: 'push',
      path: '/rows',
      value: 0,
    });
    expect(result.error?.kind).toBe('inject');
    expect(result.error?.members.map(({ path }) => path)).toEqual(['/rows/64']);
    expect(result.readings.get('/rows')?.output).toEqual([0]);
    expect(result.readings.get('/rows/0')?.keptSource).toBe(0);
    expect(result.calls).toHaveLength(64);
  });

  it('a rule can create 80 independent item reactions in one write', () => {
    const rows = Array.from({ length: 80 }, (_, index) => index);
    const schema = {
      type: 'object',
      properties: {
        start: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: (value: unknown) =>
              value === true ? { '../rows': rows } : {},
          },
        },
        rows: {
          items: {
            type: JSON_VALUE_TYPES,
            controls: { injectTo: 'v => ({"../../last": v})' },
          },
        },
        last: { type: JSON_VALUE_TYPES },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { start: true },
    });
    expect(loaded.calls).toHaveLength(81);
    expect(loaded.readings.get('/rows')?.output).toEqual(rows);
    expect(loaded.readings.get('/last')?.output).toBe(79);
    const off = step(schema, loaded.state, { path: '/start', value: false });
    const result = step(schema, off.state, { path: '/start', value: true });
    expect(result.error).toBeUndefined();
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/start', true],
    ]);
    expect(result.readings.get('/last')?.output).toBe(79);
  });

  it('a detached rule retains its count until the operation ends', () => {
    const schema = {
      type: 'object',
      properties: { a: { type: 'number' } },
      allOf: [
        {
          controls: { active: './a % 2 === 0' },
          properties: {
            a: { controls: { injectTo: 'v => ({"../a": v + 1})' } },
          },
        },
        {
          controls: { active: './a % 2 !== 0' },
          properties: {
            a: { controls: { injectTo: 'v => ({"../a": v + 1})' } },
          },
        },
      ],
    };
    const loaded = step(schema, undefined, { kind: 'load', value: { a: 0 } });
    expect(loaded.error).toBeUndefined();
    expect(loaded.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/a', 0],
    ]);
    expect(loaded.readings.get('/a')?.output).toBe(0);
    const result = step(schema, loaded.state, { path: '/a', value: 1 });
    expect(result.error?.kind).toBe('inject');
    expect(result.error?.members.map(({ path }) => path)).toEqual(['/a']);
    expect(result.calls).toHaveLength(128);
    expect(result.readings.get('/a')?.keptSource).toBe(1);
  });
});
