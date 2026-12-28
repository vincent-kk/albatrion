import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

const NUMBER = { type: 'number' };

/** Declare numbers by name, one letter each. */
const declare = (names: string) => ({
  properties: Object.fromEntries([...names].map((name) => [name, NUMBER])),
});
const CONDITION = { controls: { active: '/on === 1' } };

/** List the names of one object's fields as its template lays them out. */
const listNames = (target: object, place: object) =>
  blueprint({
    type: 'object',
    $defs: { target: { type: 'object', ...target } },
    properties: { on: NUMBER, field: { $ref: '#/$defs/target', ...place } },
  })
    .root.childEntries.find(({ name }) => name === 'field')!
    .node.childEntries.map(({ name }) => name)
    .join('');

// The layout is fixed when the form is built, so a condition shows or hides a field and never moves another one.
it.each([
  [{ ...declare('a'), allOf: [{ ...CONDITION, ...declare('b') }] }, declare('c'), 'abc'],
  [declare('a'), { ...declare('b'), allOf: [{ ...CONDITION, ...declare('c') }] }, 'abc'],
  [{ ...declare('a'), allOf: [{ ...CONDITION, ...declare('cb') }] }, declare('bc'), 'acb'],
])('gives the fields of a conditional fragment a place of their own: %#', (target, place, expected) => {
  expect(listNames(target, place)).toBe(expected);
});
