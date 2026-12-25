import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** Two fragments that declare the rows of `s` with different types. */
const declarations = [
  {
    controls: { active: '/on === 1' },
    properties: { s: { type: 'array', items: { type: 'string' } } },
  },
  {
    controls: { active: '/on !== 1' },
    properties: {
      s: {
        type: 'array',
        items: { type: 'object', properties: { x: number } },
      },
    },
  },
];

describe('a formula that reads a whole list', () => {
  it.each([
    ['first', declarations],
    ['last', [...declarations].reverse()],
  ])(
    'reads the rows as they show, with the type of the other rows declared %s',
    (_, allOf) => {
      const { outputs } = replayInputs(
        {
          type: 'object',
          properties: {
            on: number,
            q: {
              type: 'string',
              controls: { derived: 'JSON.stringify(../s ?? 0)' },
            },
          },
          allOf,
        } as AuthoredSchema,
        { on: 3, s: [{ x: 5 }] },
        [
          { set: ['/s/0/x', 6] },
          { push: ['/s', { x: 7 }] },
          { overwrite: { on: 1, s: ['a'] } },
          { overwrite: { on: 3, s: [{ x: 8 }] } },
        ],
      );
      expect(outputs).toEqual(
        [
          { on: 3, s: [{ x: 5 }] },
          { on: 3, s: [{ x: 6 }] },
          { on: 3, s: [{ x: 6 }, { x: 7 }] },
          { on: 1, s: ['a'] },
          { on: 3, s: [{ x: 8 }] },
        ].map((form) => ({ ...form, q: JSON.stringify(form.s) })),
      );
    },
  );
});
