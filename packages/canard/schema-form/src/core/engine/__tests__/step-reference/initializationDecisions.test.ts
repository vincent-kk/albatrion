import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

/** The eight load boundary decisions, with their schemas, input and output. */
const decisions: readonly {
  name: string;
  schema: Schema;
  data: unknown;
  expected: unknown;
  error?: 'solve';
}[] = [
  {
    name: '60: replaces omitted unprotected compound entries',
    schema: {
      properties: {
        a: {
          controls: {
            injectTo: 'v => ({"../box": {owned:100,made:2,removed:3}})',
          },
        },
        b: { controls: { injectTo: 'v => ({"../box": {owned:200,made:4}})' } },
        box: { properties: { owned: {}, made: {}, removed: {} } },
      },
    },
    data: { a: 1, b: 1, box: { owned: 7 } },
    expected: { a: 1, b: 1, box: { owned: 7, made: 4 } },
  },
  {
    name: '61: a short array preserves an explicit null at its position',
    schema: {
      properties: {
        a: { controls: { injectTo: 'v => ({"../rows":[8,9]})' } },
        b: { controls: { injectTo: 'v => ({"../rows":[6]})' } },
        rows: { type: 'array', items: {} },
      },
    },
    data: { a: 1, b: 1, rows: [undefined, null] },
    expected: { a: 1, b: 1, rows: [6, null] },
  },
  {
    name: '62: an explicitly empty container survives an incompatible replacement',
    schema: {
      properties: {
        a: { controls: { injectTo: 'v => ({"../box":null})' } },
        box: {
          type: ['object', 'null'],
          properties: { x: {} },
          options: { omitEmpty: false },
        },
      },
    },
    data: { a: 1, box: {} },
    expected: { a: 1, box: {} },
  },
  {
    name: '63: an incompatible initialized ancestor blocks a descendant write',
    schema: {
      properties: {
        a: { controls: { injectTo: 'v => ({"../box":null,"../box/n":3})' } },
        box: { type: ['object', 'null'], properties: { n: {} } },
      },
    },
    data: { a: 1, box: null },
    expected: { a: 1, box: null },
  },
  {
    name: '64: a newly selected default replaces a provisional formula value',
    schema: {
      properties: { g: { default: 'on' }, v: { controls: { derived: '3' } } },
      allOf: [
        {
          controls: { active: './g === "on"' },
          properties: { v: { default: 2 } },
        },
      ],
    },
    data: {},
    expected: { g: 'on', v: 2 },
  },
  {
    name: '65: a default selector and the formula it suspends use the Solve budget',
    schema: {
      properties: { v: { controls: { derived: '4' } } },
      allOf: [
        {
          controls: { active: './v === 4' },
          properties: { v: { default: 2 } },
        },
      ],
    },
    data: {},
    expected: {},
    error: 'solve',
  },
  {
    name: '66: a child default protects the child while a parent formula still computes',
    schema: {
      properties: {
        box: {
          controls: { derived: '({y:9})' },
          properties: { x: { default: 1 }, y: {} },
        },
      },
    },
    data: {},
    expected: { box: { x: 1, y: 9 } },
  },
  {
    name: '67: an uninitialized formula observes ordinary staleness after a rule write',
    schema: {
      properties: {
        t: { controls: { injectTo: 'v => ({"../d":9})' } },
        d: { controls: { derived: '3' } },
      },
    },
    data: { t: 1 },
    expected: { t: 1, d: 9 },
  },
];

it.each(decisions)('$name', ({ schema, data, expected, error }) => {
  const result = step(schema, undefined, { kind: 'load', value: data });
  expect(result.error?.kind).toBe(error);
  expect(result.readings.get('')?.output).toEqual(expected);
  if (error) expect(result.state.memory.marks.size).toBe(0);
});
