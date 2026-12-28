import { expect, it } from 'vitest';

import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';
import { playAnswer } from '@/schema-form/core/engine/__tests__/fixtures/playAnswer';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

/**
 * Every row has a number of its own while it stands, and gives it back once. A number that is given back twice goes to two
 * later rows, which then share one value. The outputs are the answers of the Lean model.
 */
const number = { type: 'number' };
const list = (items: object) => ({ type: 'array', items });
const object = (properties: object) => ({ type: 'object', properties });
const whenOn = (declared: object, rest: object = { properties: {} }) => ({
  type: 'object',
  ...rest,
  allOf: [{ controls: { active: '/on === 1' }, properties: declared }],
});
const cube = list(list(list(number)));
const merge = (value: object) => ({ merge: value });

it.each<[string, object, object, Record<string, unknown>[], unknown]>([
  [
    'a longer list in place of a hidden one',
    whenOn({ l: cube }),
    { l: [[[1]]] },
    [
      merge({ on: 1, l: [[[1]], [[2]]] }),
      merge({ l: [[[3, 4], [5]], [[6, 7]]] }),
    ],
    { on: 1, l: [[[3, 4], [5]], [[6, 7]]] },
  ],
  [
    'a longer innermost list',
    whenOn({ l: cube }),
    { l: [[[1]]] },
    [merge({ on: 1, l: [[[1, 2]]] }), merge({ l: [[[180, 181]]] })],
    { on: 1, l: [[[180, 181]]] },
  ],
  [
    'a list in a row',
    { type: 'object', properties: { rows: list(whenOn({ l: cube })) } },
    { rows: [{ l: [[[1]]] }] },
    [merge({ on: 1, rows: [{ l: [[[1]], [[2]]] }] })],
    { on: 1, rows: [{ l: [[[1]], [[2]]] }] },
  ],
  [
    'lists in objects that hide and return',
    whenOn({ l: list(object({ a: list(number) })) }),
    { l: [{ a: [1] }] },
    [
      merge({ on: 1, l: [{ a: [1] }, { a: [2] }] }),
      merge({ on: 0 }),
      merge({ on: 1 }),
    ],
    { on: 1, l: [{ a: [1] }, { a: [2] }] },
  ],
])(
  'gives the number of a row back once: %s',
  (name, schema, initial, steps, output) => {
    const answer = {
      name,
      schema: schema as Record<string, unknown>,
      initial,
      steps,
      reads: [],
    };
    const root = openAnswerForm(answer);
    if (typeof root === 'string') throw new Error(root);
    playAnswer(root, answer);
    expect(root.outputValue).toEqual(output);
    expect(rebuildAnswerForm(answer).differences).toEqual([]);
  },
);

it('publishes nothing for a row that an earlier formula of its wave ended', () => {
  const derived = { ...number, controls: { derived: '/x + 1' } };
  const schema = whenOn(
    { a: list(object({ d: derived, e: derived })) },
    { properties: { on: number, x: number } },
  );
  // The list has no value, so what `d` asks for makes it an empty one, and the row of `e` is gone.
  const { inputs, differences } = rebuildAnswerForm({
    name: 'two requests',
    schema,
    initial: { a: [{}], x: 1 },
    steps: [{ set: ['on', 1] }],
    reads: [],
  });
  expect(inputs).toBe(2);
  expect(differences).toEqual([]);
});
