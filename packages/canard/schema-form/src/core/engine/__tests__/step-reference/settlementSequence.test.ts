import { describe, expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';
import type { Schema } from './types';

describe('reference settlement sequence', () => {
  it('publishes only a fully solved dependency chain', () => {
    const schema = {
      type: 'object',
      properties: {
        a: { type: 'number' },
        d1: { type: 'number', controls: { derived: '../a + 1' } },
        d2: {
          type: 'number',
          controls: {
            derived: '../d1 - ../a',
            injectTo: 'v => ({ "../seen": v })',
          },
        },
        seen: { type: 'number' },
      },
    };
    let result = step(schema, undefined, { kind: 'load', value: { a: 1 } });
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/d2', 1],
    ]);
    expect(result.readings.get('/seen')?.output).toBe(1);
    expect(result.readings.get('/d2')?.output).toBe(1);
    for (const value of [10, -2, 3]) {
      result = step(schema, result.state, { path: '/a', value });
      expect(result.calls).toEqual([]);
      expect(result.readings.get('/d2')?.output).toBe(1);
      expect(result.readings.get('/seen')?.output).toBe(1);
    }
  });

  it('fills the gated ancestor default before descendant defaults', () => {
    const schema = {
      type: 'object',
      properties: {
        g: { type: JSON_VALUE_TYPES, default: 'on' },
        o: {
          properties: {
            a: { type: JSON_VALUE_TYPES, default: 'C' },
            b: { type: JSON_VALUE_TYPES, default: 'Q' },
          },
        },
      },
      allOf: [
        {
          controls: { active: './g === "on"' },
          properties: { o: { default: { a: 'P' } } },
        },
      ],
    };
    const result = step(schema, undefined, { kind: 'load', value: {} });
    expect(result.readings.get('')?.output).toEqual({
      g: 'on',
      o: { a: 'P', b: 'Q' },
    });
  });

  it('fills a default that remains selected after another default', () => {
    const schema = {
      type: 'object',
      properties: {
        mode: { type: JSON_VALUE_TYPES, default: 'pro' },
        quota: { type: 'number' },
      },
      allOf: [
        {
          controls: { active: './mode !== "free"' },
          properties: { quota: { default: 100 } },
        },
      ],
    };
    const result = step(schema, undefined, { kind: 'load', value: {} });
    expect(result.readings.get('')?.output).toEqual({
      mode: 'pro',
      quota: 100,
    });
  });

  it('calls the country handler with the default once', () => {
    const schema = {
      type: 'object',
      properties: {
        country: {
          type: JSON_VALUE_TYPES,
          default: 'KR',
          controls: {
            injectTo: (value: unknown) =>
              value === 'KR' ? { '../cur': 'KRW' } : { '../err': true },
          },
        },
        cur: { type: 'string' },
        err: { type: 'boolean' },
      },
    };
    const result = step(schema, undefined, { kind: 'load', value: {} });
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/country', 'KR'],
    ]);
    expect(result.readings.get('')?.output).toEqual({
      country: 'KR',
      cur: 'KRW',
    });
  });

  it('advances the formula key before the injection layer', () => {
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
    const loaded = step(schema, undefined, { kind: 'load', value: {} });
    const result = step(schema, loaded.state, { path: '/x', value: 2 });
    expect(result.readings.get('/d')?.output).toBe(999);
  });

  it('recomputes a formula when an intermediate dependency returns', () => {
    const schema = {
      type: 'object',
      properties: {
        a: { type: JSON_VALUE_TYPES, default: 1 },
        t: { type: JSON_VALUE_TYPES, controls: { derived: '../a + 1' } },
        kick: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: 'v => v === 1 ? ({"../a": 2, "../phase": 1}) : ({})',
          },
        },
        phase: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => v === 1 ? ({"../a": 1}) : ({})' },
        },
      },
    };
    const loaded = step(schema, undefined, { kind: 'load', value: {} });
    expect(loaded.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/kick', undefined],
      ['/phase', undefined],
    ]);
    const overridden = step(schema, loaded.state, { path: '/t', value: 99 });
    const result = step(schema, overridden.state, { path: '/kick', value: 1 });
    expect(result.readings.get('/a')?.output).toBe(1);
    expect(result.readings.get('/t')?.output).toBe(2);
  });

  it('recomputes a derived descendant when a container is replaced', () => {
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
    const loaded = step(schema, undefined, { kind: 'load', value: {} });
    const result = step(schema, loaded.state, {
      path: '/line',
      value: { qty: 2 },
    });
    expect(result.readings.get('/line')?.output).toEqual({ qty: 2, fee: 5 });
  });

  it('keeps both supplied values in a copy loop on load', () => {
    const a = { type: JSON_VALUE_TYPES, controls: { derived: '../b' } };
    const b = { type: JSON_VALUE_TYPES, controls: { derived: '../a' } };
    const load = { kind: 'load', value: { a: 0, b: 1 } } satisfies {
      kind: 'load';
      value: unknown;
    };
    expect(
      step(
        { type: 'object', properties: { a, b } },
        undefined,
        load,
      ).readings.get('')?.output,
    ).toEqual({ a: 0, b: 1 });
    expect(
      step(
        { type: 'object', properties: { b, a } },
        undefined,
        load,
      ).readings.get('')?.output,
    ).toEqual({ a: 0, b: 1 });
  });

  it('compares batch writes with the output after the preceding write', () => {
    const schema = {
      type: 'object',
      properties: { a: { type: JSON_VALUE_TYPES, default: 1 } },
    };
    const loaded = step(schema, undefined, { kind: 'load', value: {} });
    const result = step(schema, loaded.state, {
      kind: 'batch',
      writes: [
        { path: '/a', value: 2 },
        { path: '/a', value: 1 },
      ],
    });
    expect(result.readings.get('/a')?.output).toBe(1);
  });

  it('calls a newly attached handler with the unchanged value', () => {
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
    const loaded = step(schema, undefined, { kind: 'load', value: {} });
    const result = step(schema, loaded.state, { path: '/lock', value: true });
    expect(result.readings.get('/out')?.output).toBe(5);
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/n', 5],
    ]);
  });

  it('narrows a directly read union without rewriting its source', () => {
    const schema: Schema = {
      type: 'object',
      properties: { p: { type: ['string', 'number'] } },
      allOf: [
        {
          controls: { active: './p === "42"' },
          properties: { p: { type: 'number' } },
        },
      ],
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { p: 'hi' },
    });
    const result = step(schema, loaded.state, { path: '/p', value: '42' });
    expect(result.error).toBeUndefined();
    expect(result.readings.get('/p')).toMatchObject({
      keptSource: '42',
      value: 42,
      output: 42,
      types: ['number'],
      isLive: true,
    });
    expect(result.state.memory).toEqual(loaded.state.memory);
    expect(result.calls).toEqual([]);
  });
});
