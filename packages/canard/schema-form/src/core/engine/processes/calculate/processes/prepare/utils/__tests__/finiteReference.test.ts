import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { applyAnswerStep } from '@/schema-form/core/engine/__tests__/fixtures/applyAnswerStep';
import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';

const number = { type: 'number' } as const;
const ref = { $ref: '#/$defs/T' } as const;
const object = { type: 'object', properties: { x: number } } as const;
const mixed = { type: ['object', 'array'] };
const group = { virtual: { g: { fields: ['first', 'second'] } } };

it('shares a key outside both a row and a tuple and follows the row after insertion', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        r: { type: 'array', items: ref },
        t: { type: 'array', prefixItems: [ref] },
      },
      $defs: {
        T: {
          type: 'object',
          properties: { x: { ...number, controls: { derived: '../../../loose + 1' } } },
        },
      },
    },
    defaultValue: { loose: 4, r: [{}], t: [{}] } as never,
  });
  expect(root.find('/r/0/x')!.value).toBe(5);
  expect(root.find('/t/0/x')!.value).toBe(5);
  applyAnswerStep(root, { insert: ['r', 0, {}] });
  applyAnswerStep(root, { merge: { loose: 8 } });
  expect(root.find('/r/0/x')!.value).toBe(9);
  expect(root.find('/r/1/x')!.value).toBe(9);
  expect(root.find('/t/0/x')!.value).toBe(9);
});

it.each([
  ['default', { ...object, default: { x: 2 } }, { ...mixed, items: number }, {}, 'array'],
  ['tuple', { ...object, default: {} }, { ...mixed, prefixItems: [number] }, {}, 'array'],
  ['key', { ...number, controls: { derived: '../other + 1' } }, { ...mixed, items: number }, {}, 'array'],
  ['group', { ...object, default: {} }, number, group, 'virtualGroup'],
  ['without declared rows', { ...object, default: {} }, mixed, {}, 'opened'],
  ['group with a fixed reference', object, number, group, 'opened'],
  ['rows with a fixed reference', object, { ...mixed, items: number }, {}, 'opened'],
] as const)('checks the source layout alongside a shared binding: %s', (name, T, u, options, expected) => {
  const result = openAnswerForm({
    name,
    schema: {
      type: 'object',
      options,
      properties: { first: number, second: number, u, a: ref, b: ref },
      $defs: { T },
    },
    initial: {},
    steps: [],
    reads: [],
  });
  expect(typeof result === 'string' ? result : 'opened').toBe(expected);
});
