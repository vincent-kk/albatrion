import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const object = { type: 'object', properties: { x: number } };
const array = { type: 'array', items: number };

it.each([
  { part: object, value: {} },
  { part: array, value: [] },
])('applies the default to a $part.type host even when the piece declares children', ({ part, value }) => {
  const readings = playForm({
    name: 'container default',
    schema: {
      type: 'object',
      properties: {
        f: {
          type: part.type,
          options: { omitEmpty: false },
          allOf: [{ ...part, controls: { default: value } }],
        },
      },
    },
    initial: {},
    steps: [],
  }, undefined, (root) => {
    const f = root.find('/f')!;
    expect(f.value).toEqual(value);
    expect(f.jsonSchema).toHaveProperty('controls.default', value);
    expect(root.find('/f/x')?.jsonSchema ?? {}).not.toHaveProperty('controls.default');
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({ f: value });
});

it.each([
  { keyword: 'items', reference: false },
  { keyword: 'items', reference: true },
  { keyword: 'prefixItems', reference: false },
  { keyword: 'prefixItems', reference: true },
])('takes a fragment default on a $keyword row (reference $reference)', ({ keyword, reference }) => {
  const row = { type: 'object', allOf: [{ ...object, controls: { default: {} } }] };
  const item = reference ? { $ref: '#/$defs/D' } : row;
  const readings = playForm({
    name: 'row with children',
    schema: {
      type: 'array',
      ...(reference && { $defs: { D: row } }),
      [keyword]: keyword === 'items' ? item : [item],
    },
    initial: [null],
    steps: [],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual([{}]);
});

it('keeps the child and host values as a blank formula enters and leaves', () => {
  const readings = playForm({
    name: 'child and blank formula',
    schema: {
      type: 'object',
      properties: { s: number, x: number },
      allOf: [{ ...object, controls: { active: './s === 1', derived: '' } }],
    },
    initial: { s: 0, x: 4 },
    steps: [{ set: ['s', 1] }, { set: ['x', 9] }, { set: ['s', 0] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { s: 0, x: 4 }, { s: 1, x: 4 }, { s: 1, x: 9 }, { s: 0, x: 9 },
  ]);
});

it.each([
  { part: object, value: { x: 3 } },
  { part: array, value: [3] },
])('refuses the writing formula on its $part.type host by name', ({ part, value }) => {
  const host = { type: part.type, allOf: [{ ...part, controls: { derived: '/s + 7' } }] };
  for (const row of [false, true]) {
    const result = playForm({
      name: 'unsupported writing formula',
      schema: { type: 'object', properties: { s: number, f: row ? { type: 'array', items: host } : host } },
      initial: { s: 1, f: row ? [value] : value },
      steps: [],
    });
    expect(result).toBe(row ? 'derivedItemRoot' : 'derivedContainer');
  }
});
