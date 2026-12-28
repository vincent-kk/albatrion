import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { applyAnswerStep } from '@/schema-form/core/engine/__tests__/fixtures/applyAnswerStep';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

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

/** Open a form whose shared target `T` is bound twice beside a field `u`. */
const openBeside = (T: object, u: object, options: object, value: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      options,
      properties: { first: number, second: number, u, a: ref, b: ref },
      $defs: { T },
    } as AuthoredSchema,
    defaultValue: value as never,
  });

it.each([
  ['a default', { ...object, default: { x: 2 } }, { ...mixed, items: number }],
  ['a default and a tuple', { ...object, default: {} }, { ...mixed, prefixItems: [number] }],
  ['a default and no declared row', { ...object, default: {} }, mixed],
  ['a key no field declares', { ...number, controls: { derived: '../other + 1' } }, { ...mixed, items: number }],
  ['a target alone', object, { ...mixed, items: number }],
])('ends the rows of a field that turns into an object beside a shared binding: %s', (_, T, u) => {
  const root = openBeside(T, u, {}, { u: [4] });
  expect(root.find('/u')!.value).toEqual([4]);
  applyAnswerStep(root, { merge: { u: {} } });
  expect(root.find('/u')!.value).toEqual({});
  expect(root.find('/u/0')).toBeNull();
  applyAnswerStep(root, { merge: { u: [5] } });
  expect(root.find('/u')!.value).toEqual([5]);
});

it.each([
  ['a default', { ...object, default: {} }],
  ['a key no field declares', { ...number, controls: { derived: '../other + 1' } }],
  ['a target alone', object],
])('shows the values of its members in a group beside a shared binding: %s', (_, T) => {
  const root = openBeside(T, number, group, { first: 1 });
  expect(root.find('/g')!.value).toEqual([1, undefined]);
  applyAnswerStep(root, { merge: { second: 2 } });
  expect(root.find('/g')!.value).toEqual([1, 2]);
});
