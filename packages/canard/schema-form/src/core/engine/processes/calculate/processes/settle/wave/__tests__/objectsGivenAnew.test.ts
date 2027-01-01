import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { number, object } from './fixtures/schemaPieces';

/** `p` shows names while `a` is 0, beside a text while `c` is 1, which leaves it without a value. */
const form = (writes: readonly object[]) =>
  object(
    {
      a: number,
      c: number,
      open: {
        ...number,
        controls: {
          inject: (value: unknown) =>
            value === 1 ? Object.assign({ '/a': 0, '/c': 1 }, ...writes) : undefined,
        },
      },
    },
    {
      allOf: [
        {
          properties: {
            p: {
              properties: { x: number, z: number },
              controls: { active: '/a === 0' },
            },
          },
        },
        {
          controls: { active: '/c === 1' },
          properties: { p: { type: 'string' } },
        },
      ],
    },
  ) as AuthoredSchema;
const inputs: Input[] = [{ set: ['/open', 1] }, { set: ['/c', 0] }];

/** Every value is the answer of the Lean model; the table holds the origin `given-anew-while-hidden`. */
describe('an object that a handler gives a hidden field', () => {
  const show = (...writes: object[]) =>
    replayInputs(form(writes), { a: 1, c: 0, p: { x: 1, z: 2 } }, inputs)
      .outputs[2];

  it('has no part in the object that the same handler ended there', () => {
    expect(show({ '/p': null }, { '/p/z': 9 })).toEqual({
      a: 0,
      c: 0,
      open: 1,
      p: { z: 9 },
    });
  });

  it('goes on with the object that was hidden where nothing ended it', () => {
    expect(show({ '/p/z': 9 })).toEqual({
      a: 0,
      c: 0,
      open: 1,
      p: { x: 1, z: 2 },
    });
  });
});
