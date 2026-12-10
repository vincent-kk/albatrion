import { describe, expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

describe('rule reaction budgets', () => {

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
