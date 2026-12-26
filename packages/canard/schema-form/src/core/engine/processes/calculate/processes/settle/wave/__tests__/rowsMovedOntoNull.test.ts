import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** `v` is a field while `c` is not 1, and an undeclared key otherwise. */
const row = {
  type: ['object', 'null'],
  properties: { c: number },
  allOf: [{ controls: { active: './c !== 1' }, properties: { v: number } }],
};
const form = (items: object) =>
  ({
    type: 'object',
    properties: { l: { type: 'array', items } },
  }) as AuthoredSchema;
const keyed = { c: 1, v: 7 };

/** Every result is the answer of the Lean model. */
describe('a row that moves to a place where null stood', () => {
  it.each<
    readonly [
      title: string,
      items: object,
      initial: readonly unknown[],
      input: Input,
      last: readonly unknown[],
    ]
  >([
    ['by a removal', row, [null, keyed], { remove: ['/l', 0] }, [keyed]],
    [
      'by an insertion',
      row,
      [keyed, null],
      { insert: ['/l', 0, { c: 2 }] },
      [{ c: 2 }, keyed, null],
    ],
    [
      'with an object inside',
      {
        type: ['object', 'null'],
        properties: { o: { ...row, type: 'object' } },
      },
      [null, { o: keyed }],
      { remove: ['/l', 0] },
      [{ o: keyed }],
    ],
  ])('keeps its undeclared key, moved %s', (_, items, initial, input, last) => {
    const { outputs } = replayInputs(form(items), { l: initial }, [input]);
    expect(outputs.at(-1)).toEqual({ l: last });
  });
});
