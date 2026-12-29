import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const N = { $ref: '#/$defs/N' };
const number = { type: 'number' };

/** An address is an object of its own definition under one condition and another type under the next. */
const alternate = (other: object): AuthoredSchema =>
  ({
    type: 'object',
    properties: { top: N },
    $defs: {
      N: {
        type: 'object',
        properties: { k: number },
        allOf: [
          { controls: { active: './k === 0' }, properties: { next: N } },
          { controls: { active: './k === 1' }, properties: { next: other } },
        ],
      },
    },
  }) as AuthoredSchema;

it.each([
  ['a list', { type: 'array', items: number }, [1, 3]],
  ['a list of the definition', { type: 'array', items: N }, [{ k: 3 }]],
  ['a number', number, 4],
])(
  'gives the address of an opened recursion back to %s when the condition for it holds again',
  (_, other, next) => {
    const { root, outputs } = replayInputs(
      alternate(other),
      { top: { k: 1, next } },
      [0, 2, 1, 0].map((k) => ({ set: ['/top/k', k] })),
    );
    expect(outputs).toEqual([
      { top: { k: 1, next } },
      { top: { k: 0 } },
      { top: { k: 2 } },
      { top: { k: 1, next } },
      { top: { k: 0 } },
    ]);
    expect(root.find('/top/next')?.type).toBe('object');
  },
);

it('keeps the fields below a recursion that closes and opens again', () => {
  const { outputs } = replayInputs(
    alternate(number),
    { top: { k: 0, next: { k: 0, next: { k: 5 } } } },
    [{ set: ['/top/k', 2] }, { set: ['/top/k', 0] }],
  );
  expect(outputs).toEqual([
    { top: { k: 0, next: { k: 0, next: { k: 5 } } } },
    { top: { k: 2 } },
    { top: { k: 0, next: { k: 0, next: { k: 5 } } } },
  ]);
});
