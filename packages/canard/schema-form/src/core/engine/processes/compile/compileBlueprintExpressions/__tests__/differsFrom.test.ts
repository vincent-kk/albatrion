import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

/** Compile a field with this condition and read what is known of it. */
const read = (active: string) => {
  const { expressions } = blueprint({
    type: 'object',
    properties: {
      a: { type: 'number' },
      b: { type: 'number' },
      c: { type: 'number', controls: { active } },
    },
  });
  const [{ equality, differsFrom }] = expressions;
  return { equality: equality?.literals, differsFrom };
};

it.each([
  ['../a !== 1', [1]],
  ['(1 !== (../a))', [1]],
  ['../a !== "x"', ['x']],
])('knows the one value for which %s fails', (active, differsFrom) => {
  expect(read(active)).toEqual({ equality: undefined, differsFrom });
});

it.each([
  '../a !== 1 || ../a === 2',
  '../a !== 1 && ../a !== 2',
  '../a !== ../b',
  '../a + 1 !== 1',
  '!(../a === 1)',
  '../a != 1',
])('knows nothing of %s', (active) => {
  expect(read(active)).toEqual({ equality: undefined, differsFrom: undefined });
});

it('takes the operator inside a text for a part of the text', () => {
  expect(read('../a === "!=="')).toEqual({ equality: ['!=='], differsFrom: undefined });
});
