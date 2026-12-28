import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { ArrayNode } from '@/schema-form/core/surface';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import type { Schema } from '../../../__tests__/step-reference/types';

/** The Lean model gives the values of these histories (named form `types-without-common-one` and its variants). */
const object = { type: 'object', properties: { x: { type: 'number' } } };
const array = { type: 'array', items: { type: 'number' } };
const number = { type: 'number' };
const string = { type: 'string' };

/** `a` has the first type, and the second as well while `on` is 1. */
const formOf = (first: Schema, second: Schema): Schema => ({
  type: 'object',
  properties: { on: number, m: number },
  allOf: [
    { controls: { active: '/on !== 9' }, properties: { a: first } },
    { controls: { active: '/on === 1' }, properties: { a: second } },
  ],
});

/** Write to an address and leave aside the report of the conflict, which the commit does not depend on. */
function write(
  { root }: ReturnType<typeof startSceneRun>,
  path: string,
  value: unknown,
): void {
  try {
    (path ? root.find(path) : root)?.setValue(value);
  } catch (error) {
    if (Reflect.get(Object(error), 'code') !== FormErrorCode.SharedNodeConflict)
      throw error;
  }
}

it.each([
  { name: 'a number and a string', schema: formOf(number, string), a: 5 },
  {
    name: 'an object and an array',
    schema: formOf(object, array),
    a: { x: 1 },
  },
  { name: 'an array and an object', schema: formOf(array, object), a: [1, 2] },
])('keeps the source of $name until the conflict ends', ({ schema, a }) => {
  const run = startSceneRun({ schema }, { on: 1, a });
  expect(run.root.outputValue).toEqual({ on: 1 });
  expect(run.root.find('/a')?.isMisfit).toBe(true);
  write(run, '/on', 0);
  expect(run.root.outputValue).toEqual({ on: 0, a });
  expect(run.root.find('/a')?.isMisfit).toBe(false);
});

/** `a` is an object while `on` is 3, a number and an object while it is 2, and absent while it is 9. */
const fragmentOf = (active: string, a: Schema) => ({
  controls: { active },
  properties: { a },
});
const conflict = [
  fragmentOf('/on === 2', number),
  fragmentOf('/on === 2 || /on === 3', object),
];
const conflicting = (allOf: Schema[]): Schema => ({
  type: 'object',
  properties: { on: number },
  allOf,
});

it.each([
  { name: 'arrives', before: undefined, from: 2, a: { x: 2, y: 6 } },
  {
    name: 'arrives with the field',
    before: undefined,
    from: 9,
    a: { x: 2, y: 6 },
  },
  { name: 'was there', before: { x: 1 }, from: 2, a: { x: 1, y: 6 } },
  {
    name: 'was there before the field left',
    before: { x: 1 },
    from: 9,
    a: { x: 1, y: 6 },
  },
])(
  'keeps the first values of an object that $name when the conflict ends',
  ({ before, from, a }) => {
    for (const allOf of [conflict, [...conflict].reverse()]) {
      const run = startSceneRun(
        { schema: conflicting(allOf) },
        { on: 3, a: before },
      );
      write(run, '/on', from);
      write(run, '', { on: 2, a: { x: 2, y: 6 } });
      expect(run.root.outputValue).toEqual({ on: 2 });
      write(run, '/on', 3);
      expect(run.root.outputValue).toEqual({ on: 3, a });
    }
  },
);

it.each([
  { name: 'a number and a string', schema: formOf(number, string), a: 5 },
  {
    name: 'an object and an array',
    schema: formOf(object, array),
    a: { x: 1 },
  },
  { name: 'an array and an object', schema: formOf(array, object), a: [1, 2] },
])('forgets the source of $name after an empty write', ({ schema, a }) => {
  const run = startSceneRun({ schema }, { on: 1, a });
  write(run, '/a', undefined);
  expect(run.root.find('/a')?.isMisfit).toBe(false);
  write(run, '/on', 0);
  expect(run.root.outputValue).toEqual({ on: 0 });
});

it('warns of the unread source once while the conflict stands', () => {
  const run = startSceneRun(
    { schema: formOf(number, string) },
    { on: 1, a: 5, m: 0 },
  );
  const warnings = () =>
    run.reports.filter(({ code }) => code === FormWarningCode.Misfit).length;
  expect(warnings()).toBe(1);
  write(run, '/m', 1);
  write(run, '/m', 2);
  expect(warnings()).toBe(1);
});

/** Decided for the public reading, which the model does not have. */
it('lists the kept children of an object that shows another type', () => {
  const kept = { x: 1, y: 2 };
  const listed = [{ path: '/a/x', value: 1 }];
  for (const [schema, on] of [
    [formOf(object, number), 1],
    [formOf(number, object), 1],
  ] as const) {
    const { root } = startSceneRun({ schema }, { on, a: kept });
    expect(root.inactiveValues).toEqual(listed);
    expect(root.find('/a')?.source).toEqual({ y: 2 });
  }
  const changing: Schema = {
    type: 'object',
    properties: { on: number },
    allOf: [
      { controls: { active: '/on === 1' }, properties: { a: object } },
      { controls: { active: '/on === 2' }, properties: { a: number } },
    ],
  };
  const run = startSceneRun({ schema: changing }, { on: 1, a: kept });
  write(run, '/on', 2);
  expect(run.root.inactiveValues).toEqual(listed);
});

/** `a` has the first type while `on` is 1 and the second while it is 2. */
const switching = (first: Schema, second: Schema): Schema => ({
  type: 'object',
  properties: { on: number },
  allOf: [
    { controls: { active: '/on === 1' }, properties: { a: first } },
    { controls: { active: '/on === 2' }, properties: { a: second } },
  ],
});
const rows = { type: 'array', items: object };

it('lists the kept rows of an array that shows another type', () => {
  const listed = [
    { path: '/a/0', value: 1 },
    { path: '/a/1', value: 2 },
  ];
  for (const schema of [formOf(array, number), formOf(number, array)]) {
    const { root } = startSceneRun({ schema }, { on: 1, a: [1, 2] });
    expect(root.inactiveValues).toEqual(listed);
  }
  const run = startSceneRun(
    { schema: switching(array, number) },
    { on: 1, a: [1, 2] },
  );
  write(run, '/on', 2);
  expect(run.root.inactiveValues).toEqual(listed);
  // The number refuses the list it gets now, so it is the source of the number and no value of a row.
  write(run, '', { on: 2, a: [5] });
  expect(run.root.inactiveValues).toEqual([]);
  expect(run.root.find('/a')?.source).toEqual([5]);
  write(run, '', { on: 1, a: [1, 2] });
  expect(run.root.inactiveValues).toEqual([]);
  // The rows were hidden with their list, so none of them changes as the number appears.
  write(run, '/on', 0);
  expect(run.root.inactiveValues).toEqual([{ path: '/a', value: [1, 2] }]);
  write(run, '/on', 2);
  expect(run.root.inactiveValues).toEqual(listed);
});

it('forgets the rows of a list that another value replaces while an object shows', () => {
  const { root, ...run } = startSceneRun(
    { schema: formOf(object, array) },
    { on: 1, a: [1, 2] },
  );
  expect(root.inactiveValues).toEqual([
    { path: '/a/0', value: 1 },
    { path: '/a/1', value: 2 },
  ]);
  write({ root, ...run }, '/a', 3);
  expect(root.inactiveValues).toEqual([]);
});

it('lists a child that was hidden before its object showed another type', () => {
  const schema = switching(
    {
      type: 'object',
      properties: { x: { ...number, controls: { active: '/show === 1' } } },
    },
    number,
  );
  const run = startSceneRun(
    {
      schema: {
        ...schema,
        properties: { on: number, show: number },
      },
    },
    { on: 1, show: 1, a: { x: 1 } },
  );
  const listed = [{ path: '/a/x', value: 1 }];
  write(run, '/show', 0);
  expect(run.root.inactiveValues).toEqual(listed);
  write(run, '/on', 2);
  expect(run.root.inactiveValues).toEqual(listed);
});

it('shows the present rows in the source of an array that shows another type', () => {
  const plain = startSceneRun(
    { schema: switching(array, number) },
    { on: 1, a: [1] },
  );
  (plain.root.find('/a') as ArrayNode).push(4);
  write(plain, '/a/0', 9);
  write(plain, '/on', 2);
  expect(plain.root.find('/a')?.source).toEqual([9, 4]);

  const nested = startSceneRun(
    { schema: switching(rows, number) },
    { on: 1, a: [{ x: 1, y: 6 }] },
  );
  write(nested, '/a/0/x', 5);
  write(nested, '/on', 2);
  expect(nested.root.find('/a')?.source).toEqual([{ x: 5, y: 6 }]);
  write(nested, '', { on: 2, a: [{ x: 7 }, { x: 8 }] });
  expect(nested.root.find('/a')?.source).toEqual([{ x: 7 }, { x: 8 }]);
});

it('shows the whole row in the source of an array when the row shows another type', () => {
  const row = fragmentOf('/on !== 9', { type: 'array', items: number });
  const second = fragmentOf('/on === 1', rows);
  const { root } = startSceneRun(
    { schema: conflicting([row, second]) },
    { on: 1, a: [{ x: 1, y: 6 }] },
  );
  expect(root.find('/a')?.source).toEqual([{ x: 1, y: 6 }]);
});
