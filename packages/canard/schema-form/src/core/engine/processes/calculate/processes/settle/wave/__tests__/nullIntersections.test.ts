import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const record = { type: ['object', 'null'], properties: { v: number } };
const filled = {
  type: ['object', 'null'],
  properties: { v: { ...number, default: 4 } },
};
const list = { type: ['array', 'null'], items: number };
const text = { type: ['string', 'null'] };
/** `p` has the first type while `a` is 1 and the second while `b` is 1. Null alone is common to them. */
const both = (first: object, second: object, extra: object = {}) =>
  ({
    type: 'object',
    properties: { a: number, b: number, ...extra },
    allOf: [
      { controls: { active: '/a === 1' }, properties: { p: first } },
      { controls: { active: '/b === 1' }, properties: { p: second } },
    ],
  }) as AuthoredSchema;
const on = (name: string): Input => ({ set: ['/' + name, 1] });
const off = (name: string): Input => ({ set: ['/' + name, 0] });

/** The outputs are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'hides an object with its fields until the other type leaves',
    both(record, list),
    { a: 1, b: 0, p: { v: 3 } },
    [on('b'), off('b')],
    [
      { a: 1, b: 0, p: { v: 3 } },
      { a: 1, b: 1 },
      { a: 1, b: 0, p: { v: 3 } },
    ],
  ],
  [
    'hides a list',
    both(list, record),
    { a: 1, b: 0, p: [5] },
    [on('b'), off('b')],
    [
      { a: 1, b: 0, p: [5] },
      { a: 1, b: 1 },
      { a: 1, b: 0, p: [5] },
    ],
  ],
  [
    'reads null',
    both(record, list),
    { a: 1, b: 1, p: { v: 3 } },
    [{ set: ['/p', null] }, off('b')],
    [
      { a: 1, b: 1 },
      { a: 1, b: 1, p: null },
      { a: 1, b: 0, p: null },
    ],
  ],
  [
    'gives a field below no default',
    both(filled, list),
    { a: 0, b: 0 },
    [{ merge: { a: 1, b: 1 } }, off('b')],
    [
      { a: 0, b: 0 },
      { a: 1, b: 1 },
      { a: 1, b: 0, p: { v: 4 } },
    ],
  ],
  [
    'keeps what an object held before a merge',
    both(record, text),
    { a: 1, b: 0, p: { v: 3 } },
    [on('b'), { merge: { p: { v: 7, z: 1 } } }, off('b')],
    [
      { a: 1, b: 0, p: { v: 3 } },
      { a: 1, b: 1 },
      { a: 1, b: 1 },
      { a: 1, b: 0, p: { v: 3, z: 1 } },
    ],
  ],
  [
    'keeps the rows of a loaded list for its fields',
    both(text, list),
    { a: 1, b: 1, p: [5] },
    [off('a')],
    [
      { a: 1, b: 1 },
      { a: 0, b: 1, p: [5] },
    ],
  ],
  [
    'gives an object that arrives the default null, because it cannot read the object',
    both({ ...record, default: null }, list),
    { a: 0, b: 0 },
    [{ merge: { a: 1, b: 1, p: { v: 3 } } }],
    [
      { a: 0, b: 0 },
      { a: 1, b: 1, p: null },
    ],
  ],
  [
    'shows a condition nothing below an object it hides',
    both(record, list, {
      q: { ...number, default: 1, controls: { active: '/p/v === undefined' } },
    }),
    { a: 0, b: 1, p: { v: 3 } },
    [on('a')],
    [
      { a: 0, b: 1, q: 1 },
      { a: 1, b: 1, q: 1 },
    ],
  ],
  [
    'shows a condition nothing below the object',
    both(record, list, {
      q: { ...number, default: 1, controls: { active: '/p/v === 3' } },
    }),
    { a: 1, b: 1 },
    [{ merge: { p: { v: 3 } } }, off('b')],
    [
      { a: 1, b: 1 },
      { a: 1, b: 1 },
      { a: 1, b: 0, p: { v: 3 }, q: 1 },
    ],
  ],
])(
  'null as the only common type %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
  },
);

it('marks an object that null alone excludes as a misfit, and null not', () => {
  const { root } = replayInputs(
    both(record, list),
    { a: 1, b: 1, p: { v: 3 } },
    [],
  );
  expect(root.find('/p')?.isMisfit).toBe(true);
  applyInput(root, { set: ['/p', null] });
  expect(root.find('/p')?.isMisfit).toBe(false);
});
