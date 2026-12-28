import { expect, it } from 'vitest';

import { createAnswerSchema } from './fixtures/modelAnswers';

it('checks both sides of the authored if when the model answered two active fragments', () => {
  const then = { properties: { x: { type: 'number' } } };
  const otherwise = { properties: { y: { type: 'number' } } };
  const form = {
    name: 'complementary conditions',
    schema: {
      allOf: [
        { controls: { active: './g === 1' }, ...then },
        { controls: { active: './g !== 1' }, ...otherwise },
      ],
    },
    engineSchema: {
      if: { properties: { g: { const: 1 } }, required: ['g'] },
      then,
      else: otherwise,
    },
    initial: {},
    steps: [],
    reads: [],
  };
  expect(createAnswerSchema(form)).toEqual(form.engineSchema);
});
