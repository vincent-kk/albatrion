import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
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
      type: 'object',
      properties: {
        a: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo: 'v => ({"../box": {owned:100,made:2,removed:3}})',
          },
        },
        b: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../box": {owned:200,made:4}})' },
        },
        box: {
          properties: {
            owned: { type: JSON_VALUE_TYPES },
            made: { type: JSON_VALUE_TYPES },
            removed: { type: JSON_VALUE_TYPES },
          },
        },
      },
    },
    data: { a: 1, b: 1, box: { owned: 7 } },
    expected: { a: 1, b: 1, box: { owned: 7, made: 4 } },
  },
  {
    name: '61: a short array preserves an explicit null at its position',
    schema: {
      type: 'object',
      properties: {
        a: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../rows":[8,9]})' },
        },
        b: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../rows":[6]})' },
        },
        rows: { type: 'array', items: { type: JSON_VALUE_TYPES } },
      },
    },
    data: { a: 1, b: 1, rows: [undefined, null] },
    expected: { a: 1, b: 1, rows: [6, null] },
  },
  {
    name: '62: an explicitly empty container survives an incompatible replacement',
    schema: {
      type: 'object',
      properties: {
        a: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../box":null})' },
        },
        box: {
          type: ['object', 'null'],
          properties: { x: { type: JSON_VALUE_TYPES } },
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
      type: 'object',
      properties: {
        a: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../box":null,"../box/n":3})' },
        },
        box: {
          type: ['object', 'null'],
          properties: { n: { type: JSON_VALUE_TYPES } },
        },
      },
    },
    data: { a: 1, box: null },
    expected: { a: 1, box: null },
  },
  {
    name: '64: a newly selected default replaces a provisional formula value',
    schema: {
      type: 'object',
      properties: {
        g: { type: JSON_VALUE_TYPES, default: 'on' },
        v: { type: JSON_VALUE_TYPES, controls: { derived: '3' } },
      },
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
      type: 'object',
      properties: { v: { type: JSON_VALUE_TYPES, controls: { derived: '4' } } },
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
      type: 'object',
      properties: {
        box: {
          controls: { derived: '({y:9})' },
          properties: {
            x: { type: JSON_VALUE_TYPES, default: 1 },
            y: { type: JSON_VALUE_TYPES },
          },
        },
      },
    },
    data: {},
    expected: { box: { x: 1, y: 9 } },
  },
  {
    name: '67: an uninitialized formula observes ordinary staleness after a rule write',
    schema: {
      type: 'object',
      properties: {
        t: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../d":9})' },
        },
        d: { type: JSON_VALUE_TYPES, controls: { derived: '3' } },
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
