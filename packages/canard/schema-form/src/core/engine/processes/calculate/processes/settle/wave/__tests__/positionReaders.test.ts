import { describe, expect, it } from 'vitest';

import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

describe('conditions that read positions of a list', () => {
  it('both follow a row when one of them reads a list inside it', () => {
    const inputs: Input[] = [
      { insert: ['/rows', 0, { m: 1 }] },
      { push: ['/rows/0/sub', { q: 1 }] },
      { remove: ['/rows', 0] },
    ];
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          x: {
            ...number,
            default: 5,
            controls: { active: '/rows/0/m === 1' },
          },
          y: {
            ...number,
            default: 7,
            controls: { active: '/rows/0/sub/0/q === 1' },
          },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                m: number,
                sub: {
                  type: 'array',
                  items: { type: 'object', properties: { q: number } },
                },
              },
            },
          },
        },
      },
      { rows: [] },
      inputs,
    );
    expect(outputs.slice(1)).toEqual([
      { x: 5, rows: [{ m: 1 }] },
      { x: 5, y: 7, rows: [{ m: 1, sub: [{ q: 1 }] }] },
      {},
    ]);
  });
});

describe('a formula that reads a position of a hidden list', () => {
  it('reads the row again once the list has a value for a row it has already', () => {
    const write = (entries: object) => (value: unknown) =>
      value === 1 ? entries : undefined;
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          a: {
            ...number,
            controls: { inject: write({ '/b': 1, '/r/1/p': [{ x: 9 }] }) },
          },
          b: { ...number, controls: { inject: write({ '/a': 0 }) } },
          seen: { ...number, controls: { derived: '/r/1/p/0/x' } },
          r: {
            type: 'array',
            prefixItems: [
              {
                type: 'object',
                properties: {
                  w: { ...number, controls: { inject: write({ '/a': 1 }) } },
                },
              },
            ],
            items: {
              type: 'object',
              properties: {
                p: {
                  type: 'array',
                  controls: { active: '/a === 1' },
                  items: {
                    type: 'object',
                    properties: {
                      x: {
                        ...number,
                        default: 5,
                        controls: { active: '/b === 1' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      { r: [{ p: [{ x: 7 }] }] },
      [{ insert: ['/r', 0, { w: 1 }] }],
    );
    expect(outputs[1]).toEqual({ a: 0, b: 1, seen: 5, r: [{ w: 1 }, {}] });
  });
});
