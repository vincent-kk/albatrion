import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };

it('keeps the outer choice out of the recursive property region', () => {
  const ref = { $ref: '#/$defs/n' };
  const schema = {
    type: 'object',
    properties: { t: ref },
    allOf: [
      {
        properties: {
          t: { properties: { next: { properties: { v: { default: 5 } } } } },
        },
      },
    ],
    $defs: {
      n: { type: ['object', 'null'], properties: { v: number, next: ref } },
    },
  };
  const initial = { t: { next: { next: null } } };
  const readings = playForm({
    name: 'property at one depth',
    schema,
    initial,
    steps: [],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({ t: { next: { v: 5, next: null } } });
});

it.each([
  { base: 'null', piece: 'string' },
  { base: 'string', piece: 'null' },
])(
  'binds and reads the object shared by a row allowing $base and a piece allowing $piece',
  ({ base, piece }) => {
    const schema = {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { $ref: '#/$defs/row', allOf: [{ type: ['object', piece] }] },
        },
      },
      $defs: { row: { type: ['object', base] } },
    };
    const readings = playForm({
      name: 'fixed kinds',
      schema,
      initial: { rows: [] },
      steps: [{ push: ['rows'] }],
    });
    if (typeof readings === 'string') throw new Error(readings);
    expect(readings[1].values['/rows/0']).toEqual({});
    expect(readings[1].output).toEqual({ rows: [{}] });
  },
);

it('selects the last formula written in pieces beside a reference', () => {
  const schema = {
    type: 'object',
    properties: {
      source: number,
      idle: number,
      p: {
        $ref: '#/$defs/field',
        allOf: [1, 2].map((add) => ({
          controls: { derived: '/source + ' + add },
        })),
      },
    },
    $defs: { field: number },
  };
  const readings = playForm({
    name: 'formula beside reference',
    schema,
    initial: { source: 1 },
    steps: [{ set: ['source', 4] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { source: 1, p: 3 },
    { source: 4, p: 6 },
  ]);
});

it('keeps the names of an object while a conditional array leaves only null to both', () => {
  const schema = {
    type: 'object',
    properties: {
      on: number,
      s: { type: ['object', 'null'], properties: { x: number } },
    },
    allOf: [
      {
        controls: { active: '/on !== 3' },
        properties: { s: { type: ['array', 'null'], items: number } },
      },
    ],
  };
  const readings = playForm({
    name: 'conditional array properties',
    schema,
    initial: { on: 3, s: { x: 4 } },
    steps: [
      { set: ['on', 1] },
      { set: ['s', null] },
      { set: ['on', 3] },
      { merge: { s: { x: 5 } } },
      { set: ['on', 1] },
      { set: ['on', 3] },
    ],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { on: 3, s: { x: 4 } },
    { on: 1 },
    { on: 1, s: null },
    { on: 3, s: null },
    { on: 3, s: { x: 5 } },
    { on: 1 },
    { on: 3, s: { x: 5 } },
  ]);
});

it('narrows an object that can be null by an alternative of several types', () => {
  const schema = {
    type: 'object',
    properties: {
      p: {
        type: ['object', 'null'],
        anyOf: [{ type: ['object', 'string'] }],
      },
    },
  };
  const readings = playForm({
    name: 'alternative with a mixed type',
    schema,
    initial: { p: {} },
    steps: [
      { merge: { p: 'a' } },
      { merge: { p: { x: 1 } } },
      { merge: { p: null } },
    ],
  });
  if (typeof readings === 'string') throw new Error(readings);
  // The answers of the model: the object and null are left of the two lists, and null is in one of them alone.
  expect(readings.map(({ values }) => values['/p'])).toEqual([
    {},
    undefined,
    { x: 1 },
    undefined,
  ]);
  expect(readings.map(({ output }) => output)).toEqual([
    {},
    {},
    { p: { x: 1 } },
    {},
  ]);
});
