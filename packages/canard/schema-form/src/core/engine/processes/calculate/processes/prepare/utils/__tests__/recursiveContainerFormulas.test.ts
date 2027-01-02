import { expect, it } from 'vitest';

import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';

const number = { type: 'number' };
const list = { type: 'array', items: number };
const object = { type: 'object', properties: { v: number } };
const node = { $ref: '#/$defs/b' };

it.each([
  ['list from the next property', list, '../n/r', [1]],
  ['object from the next property', object, '../n/r', { v: 1 }],
  ['list from a scalar', list, '../v', [1]],
] as const)(
  'refuses a calculated %s before opening a recursive layout',
  (name, shape, derived, value) => {
    const formula = { ...shape, controls: { derived } };
    const root = openAnswerForm({
      name,
      schema: {
        type: 'object',
        properties: { b: node },
        $defs: {
          b: {
            type: ['object', 'null'],
            properties: { r: formula, n: node, v: number },
          },
        },
      },
      initial: { b: { n: { n: null, r: value } } },
      steps: [],
      reads: [],
    });
    expect(typeof root === 'string' ? root : 'opened').toBe('derivedContainer');
  },
);

it('refuses a calculated list in a recursive row', () => {
  const rows = { type: 'array', items: node };
  const root = openAnswerForm({
    name: 'list in a recursive row',
    schema: {
      type: 'object',
      properties: { rows },
      $defs: {
        b: {
          type: 'object',
          properties: {
            rows,
            v: number,
            r: { ...list, controls: { derived: '../v' } },
          },
        },
      },
    },
    initial: { rows: [{ v: 1 }] },
    steps: [],
    reads: [],
  });
  expect(typeof root === 'string' ? root : 'opened').toBe('derivedContainer');
});
