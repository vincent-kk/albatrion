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
