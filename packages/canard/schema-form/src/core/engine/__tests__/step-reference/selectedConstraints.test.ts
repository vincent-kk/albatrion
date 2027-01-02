import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it.each([false, true])(
  'intersects selected enum declarations when reversed is %s',
  (reverse) => {
    const broad = { properties: { x: { enum: ['bbb', 'ccc'] } } };
    const narrow = { properties: { x: { enum: ['bbb'] } } };
    const schema = {
      type: 'object',
      properties: { x: { type: 'string', enum: ['aaa', 'bbb', 'ccc'] } },
      allOf: reverse ? [narrow, broad] : [broad, narrow],
    };
    const result = step(schema, undefined, {
      kind: 'load',
      value: { x: 'bbb' },
    });
    expect(
      result.state.committedCallbacks?.schemas.get('/x')?.jsonSchema,
    ).toHaveProperty('enum', ['bbb']);
  },
);

const constraints: [string, unknown, unknown, unknown][] = [
  ['minimum', 5, 2, 5],
  ['maximum', 5, 8, 5],
  ['exclusiveMinimum', 5, 2, 5],
  ['exclusiveMaximum', 5, 8, 5],
  ['minLength', 5, 2, 5],
  ['maxLength', 5, 8, 5],
  ['minItems', 5, 2, 5],
  ['maxItems', 5, 8, 5],
  ['minProperties', 5, 2, 5],
  ['maxProperties', 5, 8, 5],
  ['multipleOf', 6, 4, 12],
];

it.each(constraints)('conjoins %s', (key, left, right, expected) => {
  const schema: Schema = {
    type: 'object',
    properties: { x: { type: 'number', [key]: left } },
    allOf: [{ properties: { x: { [key]: right } } }],
  };
  const result = step(schema, undefined, { kind: 'load', value: { x: 12 } });
  expect(
    result.state.committedCallbacks?.schemas.get('/x')?.jsonSchema,
  ).toHaveProperty(key, expected);
});

it('intersects conflicting constants independently of enum', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      x: { type: 'object', const: { a: 1 }, enum: [{ a: 1 }] },
    },
    allOf: [
      {
        controls: { active: './enabled' },
        properties: { x: { const: { a: 2 } } },
      },
    ],
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { enabled: true, x: { a: 1 } },
  });
  const selected =
    result.state.committedCallbacks?.schemas.get('/x')?.jsonSchema;
  expect(selected).toHaveProperty('enum', []);
  expect(selected).not.toHaveProperty('const');
});

it('keeps both declarations of legacy boolean exclusive bounds', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      x: {
        type: 'number',
        minimum: 3,
        exclusiveMinimum: true,
        maximum: 6,
        exclusiveMaximum: false,
      },
    },
    allOf: [
      {
        properties: {
          x: {
            minimum: 4,
            exclusiveMinimum: false,
            maximum: 7,
            exclusiveMaximum: true,
          },
        },
      },
    ],
  };
  const result = step(schema, undefined, { kind: 'load', value: { x: 5 } });
  const selected =
    result.state.committedCallbacks?.schemas.get('/x')?.jsonSchema;
  expect(selected).toHaveProperty('minimum', 4);
  expect(selected).toHaveProperty('maximum', 6);
  expect(selected).toHaveProperty('allOf', [
    { minimum: 3, exclusiveMinimum: true },
    { maximum: 6, exclusiveMaximum: false },
    { minimum: 4, exclusiveMinimum: false },
    { maximum: 7, exclusiveMaximum: true },
  ]);
});
