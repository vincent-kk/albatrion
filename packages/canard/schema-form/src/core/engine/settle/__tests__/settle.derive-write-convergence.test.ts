import { describe, expect, it } from 'vitest';

import { replayDerivedWrites } from './fixtures/replayDerivedWrites';

describe('derived writes converge in the operation that triggers them', () => {
  it('preserves values, shape, errors, deliveries, write rounds and iterations for terminal writes', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source * 2' } },
        },
      },
      { source: 1 },
      [
        { path: '/source', value: 3 },
        { path: '/source', value: 4 },
      ],
    );
    expect(result.root.__outputValue__).toEqual({ source: 4, target: 8 });
  });

  it('keeps ancestor injectTo edges when derived writes a descendant', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          sink: { type: 'string' },
          group: {
            type: 'object',
            controls: {
              injectTo: (value: unknown) => ({
                '/sink': JSON.stringify(value),
              }),
            },
            properties: {
              value: { type: 'number', controls: { derived: '../../source' } },
            },
          },
        },
      },
      { source: 1, group: { value: 0 } },
      [{ path: '/source', value: 3 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 3,
      sink: '{"value":3}',
      group: { value: 3 },
    });
  });

  it('includes disabled gates and the rules they can introduce', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
        },
        allOf: [
          {
            controls: { active: './target > 1' },
            properties: {
              extra: { type: 'number', controls: { derived: '#/source + 10' } },
            },
          },
        ],
      },
      { source: 0 },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 2,
      target: 2,
      extra: 12,
    });
  });

  it('retains the watch-only edge after a user override', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          first: { type: 'number', controls: { derived: '../source' } },
          watched: {
            type: 'number',
            controls: { derived: '9', watch: ['../first'] },
          },
        },
      },
      { source: 1 },
      [
        { path: '/watched', value: 7 },
        { path: '/source', value: 2 },
      ],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 2,
      first: 2,
      watched: 9,
    });
  });

  it('runs every writing round of a dependency chain', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          a: { type: 'number', controls: { derived: '../source + 1' } },
          b: { type: 'number', controls: { derived: '../a + 1' } },
          c: { type: 'number', controls: { derived: '../b + 1' } },
        },
      },
      { source: 1, a: 0, b: 0, c: 0 },
      [{ path: '/source', value: 5 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 5,
      a: 6,
      b: 7,
      c: 8,
    });
  });

  it('falls back for context expressions anywhere in the blueprint', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
          other: { type: 'string', controls: { visible: '@.enabled' } },
        },
      },
      { source: 1 },
      [{ path: '/source', value: 2 }],
      { reference: false },
    );
    expect(result.root.__childrenByName__!.target.source).toBe(2);
  });

  it('falls back for whole host expressions anywhere in the blueprint', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
          other: { type: 'string', controls: { visible: '(#).source > 0' } },
        },
      },
      { source: 1 },
      [{ path: '/source', value: 2 }],
      { reference: false },
    );
    expect(result.root.__childrenByName__!.target.source).toBe(2);
  });

  it('falls back for reads not proven complete rather than guessing from an empty dependency list', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
          other: { type: 'number', controls: { derived: '(() => 9)()' } },
        },
      },
      { source: 1 },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 2,
      target: 2,
      other: 9,
    });
  });

  it('falls back for recursive templates with per-occurrence paths', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
          rows: { type: 'array', items: { $ref: '#' } },
        },
      },
      { source: 1, rows: [] },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({ source: 2, target: 2 });
    expect(result.root.__childrenByName__!.rows.__itemCount__).toBe(0);
  });

  it('preserves deferred errors and committed values', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
          broken: {
            type: 'number',
            controls: { derived: '(() => { throw new Error("bad"); })()' },
          },
        },
      },
      { source: 1, broken: 7 },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 2,
      target: 2,
      broken: 7,
    });
    expect(result.root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
    });
  });

  it('loads both supplied values in a derived cycle without exhausting the budget', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '../b + 1' } },
          b: { type: 'number', controls: { derived: '../a + 1' } },
        },
      },
      { a: 0, b: 0 },
    );
    expect(result.root.__outputValue__).toEqual({ a: 0, b: 0 });
    expect(result.root.runtime.diagnostics.status).toBe('stable');
  });
});
