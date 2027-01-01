import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const properties = { x: { ...number, default: 9 } };

it.each([
  { field: { properties }, value: {}, filled: { x: 9 } },
  { field: { items: number }, value: [1], filled: [1] },
  { field: { prefixItems: [number] }, value: [1], filled: [1] },
])('keeps null on load and writes to $field', ({ field, value, filled }) => {
  const readings = playForm({
    name: 'structural kind',
    schema: { type: 'object', properties: { f: field } },
    initial: { f: null },
    steps: [
      { overwrite: { f: value } },
      { set: ['f', null] },
      { merge: { f: value } },
      { merge: { f: null } },
      { overwrite: { f: value } },
      { overwrite: { f: null } },
    ],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { f: null }, { f: filled }, { f: null }, { f: filled },
    { f: null }, { f: filled }, { f: null },
  ]);
});

it('keeps null on a field that has rows and names from one declaration', () => {
  const readings = playForm({
    name: 'two structures',
    schema: { type: 'object', properties: { f: { properties, items: number } } },
    initial: { f: null },
    steps: [{ set: ['f', [1]] }, { set: ['f', null] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([{ f: null }, { f: [1] }, { f: null }]);
});

it('keeps null supplied by a parent default above a child default', () => {
  // DECISIONS.md, 값이 없는 부모 안의 기본값. The model tool accepts only empty container defaults.
  const readings = playForm({
    name: 'parent default',
    schema: {
      type: 'object',
      properties: {
        parent: {
          type: 'object',
          default: { f: null },
          properties: { f: { properties } },
        },
      },
    },
    initial: {},
    steps: [],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({ parent: { f: null } });
});

it('keeps null in both a prefix position and a repeating row', () => {
  const readings = playForm({
    name: 'positions',
    schema: { type: 'array', prefixItems: [{ properties }], items: { properties } },
    initial: [null, null],
    steps: [{ set: [[], [{}, {}]] }, { set: [[0], null] }, { set: [[1], null] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    [null, null], [{ x: 9 }, { x: 9 }], [null, { x: 9 }], [null, null],
  ]);
});
