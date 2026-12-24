import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** A list whose rows declare `v` only while `on` is 2. */
const inner = {
  type: 'array',
  items: {
    type: 'object',
    properties: { p: number },
    allOf: [{ controls: { active: '/on === 2' }, properties: { v: number } }],
  },
};
const form = (item: object) =>
  ({
    type: 'object',
    properties: {
      on: number,
      r: { type: 'array', items: { type: 'object', ...item } },
    },
  }) as unknown as AuthoredSchema;
const inputs: Input[] = [
  { push: ['/r', { k: 1, l: [{ p: 1, v: 6 }] }] },
  { set: ['/on', 2] },
];
const row = (value: object) => ({ r: [{ k: 1, l: [value] }] });

/** Every output is the answer of the Lean model. */
it('keeps an undeclared key in a list that a fragment of a new row declares', () => {
  const schema = form({
    properties: { k: number },
    allOf: [{ controls: { active: './k === 1' }, properties: { l: inner } }],
  });
  expect(replayInputs(schema, { r: [] }, inputs).outputs).toEqual([
    {},
    row({ p: 1, v: 6 }),
    { on: 2, ...row({ p: 1 }) },
  ]);
});

it('keeps the name for its field in a list that a condition of a new row hides at first', () => {
  const schema = form({
    properties: {
      k: number,
      l: { ...inner, controls: { active: '../k === 1' } },
    },
  });
  expect(replayInputs(schema, { r: [] }, inputs).outputs).toEqual([
    {},
    row({ p: 1 }),
    { on: 2, ...row({ p: 1, v: 6 }) },
  ]);
});
