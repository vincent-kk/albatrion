import { describe, expect, it } from 'vitest';

import { step } from './step';

describe('rule reaction budgets', () => {
  it('60 independent items writing a shared field each have their own budget', () => {
    const schema = {
      properties: {
        rows: {
          items: { controls: { injectTo: 'v => ({"../../last": v})' } },
        },
        last: {},
      },
    };
    const rows = Array.from({ length: 60 }, (_, index) => index + 1);
    const supplied = step(schema, undefined, { kind: 'load', value: { rows } });
    expect(supplied.error).toBeUndefined();
    expect(supplied.calls.map(({ value }) => value)).toEqual(rows);
    expect(supplied.readings.get('/last')?.output).toBe(60);
    const empty = step(schema, undefined, {
      kind: 'load',
      value: { rows: [] },
    });
    const result = step(schema, empty.state, { path: '/rows', value: rows });
    expect(result.error).toBeUndefined();
    expect(result.calls.map(({ value }) => value)).toEqual(rows);
    expect(result.readings.get('/last')?.output).toBe(60);
  });

  it('a chain of 60 declarations runs to its final field', () => {
    const properties = Object.fromEntries(
      Array.from({ length: 60 }, (_, index) => [
        'f' + (index + 1),
        {
          controls: {
            injectTo: (value: unknown) =>
              typeof value === 'number' && index < 59
                ? { ['../f' + (index + 2)]: value + 1 }
                : {},
          },
        },
      ]),
    );
    const loaded = step({ properties }, undefined, { kind: 'load', value: {} });
    expect(loaded.calls).toHaveLength(60);
    expect(loaded.calls.every(({ value }) => value === undefined)).toBe(true);
    expect(loaded.readings.get('')?.output).toEqual({});
    const result = step({ properties }, loaded.state, {
      path: '/f1',
      value: 1,
    });
    expect(result.error).toBeUndefined();
    expect(result.calls).toHaveLength(60);
    expect(result.readings.get('/f60')?.output).toBe(60);
  });

  it('unbounded item creation exhausts its declaration lineage', () => {
    const schema = {
      properties: {
        rows: {
          items: {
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
    expect(result.error?.members.map(({ path }) => path)).toEqual(['/rows/50']);
    expect(result.readings.get('/rows')?.output).toEqual([0]);
    expect(result.readings.get('/rows/0')?.keptSource).toBe(0);
    expect(result.calls).toHaveLength(50);
  });

  it('a rule can create 60 independent item reactions in one write', () => {
    const rows = Array.from({ length: 60 }, (_, index) => index);
    const schema = {
      properties: {
        start: {
          controls: {
            injectTo: (value: unknown) =>
              value === true ? { '../rows': rows } : {},
          },
        },
        rows: { items: { controls: { injectTo: 'v => ({"../../last": v})' } } },
        last: {},
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { start: true },
    });
    expect(loaded.calls).toHaveLength(61);
    expect(loaded.readings.get('/rows')?.output).toEqual(rows);
    expect(loaded.readings.get('/last')?.output).toBe(59);
    const off = step(schema, loaded.state, { path: '/start', value: false });
    const result = step(schema, off.state, { path: '/start', value: true });
    expect(result.error).toBeUndefined();
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/start', true],
    ]);
    expect(result.readings.get('/last')?.output).toBe(59);
  });

  it('a detached rule retains its count until the operation ends', () => {
    const schema = {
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
    expect(result.calls).toHaveLength(100);
    expect(result.readings.get('/a')?.keptSource).toBe(1);
  });
});
