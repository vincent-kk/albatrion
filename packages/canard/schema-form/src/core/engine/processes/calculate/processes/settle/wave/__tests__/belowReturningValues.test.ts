import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { number, object } from './fixtures/schemaPieces';

/** Opens `p`, which is a number until then, and writes below it in the same wave. */
const open = (write: object) => ({
  ...number,
  controls: {
    inject: (value: unknown) =>
      value === 1 ? { '/a': 1, '/b': 1, ...write } : undefined,
  },
});
/** `p` shows names while `b` is 1, and an object of any names applies beside them while `a` is 0. */
const form = (write: object) =>
  object(
    { a: number, b: number, open: open(write) },
    {
      allOf: [
        {
          properties: {
            p: { properties: { x: number }, controls: { active: '/b === 1' } },
          },
        },
        {
          controls: { active: '/a === 0' },
          properties: { p: { type: 'object' } },
        },
      ],
    },
  ) as AuthoredSchema;
const inputs: Input[] = [{ set: ['/open', 1] }, { set: ['/a', 0] }];

/** Every value is the answer of the Lean model; the table holds the origin `below-a-returning-value`. */
describe('what a handler writes below a hidden field as the field shows', () => {
  it.each<[string, object]>([
    ['one name', { '/p/x': 50 }],
    ['the whole object', { '/p': { x: 50 } }],
  ])(
    'does not come back where the value the field kept returned first, written as %s',
    (_title, write) => {
      const { outputs } = replayInputs(
        form(write),
        { a: 0, b: 0, p: 5 },
        inputs,
      );
      expect(outputs.slice(1)).toEqual([
        { a: 1, b: 1, open: 1, p: 5 },
        { a: 0, b: 1, open: 1 },
      ]);
    },
  );

  it('fills the field that kept nothing', () => {
    const { outputs } = replayInputs(
      form({ '/p/x': 50 }),
      { a: 0, b: 0 },
      inputs,
    );
    expect(outputs.slice(1)).toEqual([
      { a: 1, b: 1, open: 1, p: { x: 50 } },
      { a: 0, b: 1, open: 1, p: { x: 50 } },
    ]);
  });
});
