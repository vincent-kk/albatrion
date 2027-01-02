import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';

it.each([false, true])(
  'compares independently selected enum values when reversed is %s',
  (reverse) => {
    const broad = { properties: { x: { enum: ['bbb', 'ccc'] } } };
    const narrow = { properties: { x: { enum: ['bbb'] } } };
    compareSelectedFieldHistory(
      {
        type: 'object',
        properties: { x: { type: 'string', enum: ['aaa', 'bbb', 'ccc'] } },
        allOf: reverse ? [narrow, broad] : [broad, narrow],
      },
      [{ kind: 'load', value: { x: 'bbb' } }],
    );
  },
);

const overlapping: [string, unknown, unknown][] = [
  ['minimum', 5, 2],
  ['maximum', 5, 8],
  ['exclusiveMinimum', 5, 2],
  ['exclusiveMaximum', 5, 8],
  ['minLength', 5, 2],
  ['maxLength', 5, 8],
  ['minItems', 5, 2],
  ['maxItems', 5, 8],
  ['minProperties', 5, 2],
  ['maxProperties', 5, 8],
  ['multipleOf', 6, 4],
  ['const', 12, 13],
];

it.each(overlapping)(
  'compares the selected %s conjunction',
  (key, left, right) => {
    compareSelectedFieldHistory(
      {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          x: { type: 'number', [key]: left },
        },
        allOf: [
          {
            properties: { x: { [key]: right } },
            controls: { active: './open' },
          },
        ],
      },
      [
        { kind: 'load', value: { x: 12, open: false } },
        { path: '/open', value: true },
      ],
    );
  },
);

it('compares an empty selected enum as present', () => {
  compareSelectedFieldHistory(
    { type: 'object', properties: { x: { type: 'string', enum: [] } } },
    [{ kind: 'load', value: { x: 'bbb' } }],
  );
});

it('publishes empty enum and crossed bounds when two gated constraints conflict', () => {
  const schema = {
    type: 'object',
    properties: {
      lower: { type: 'boolean' },
      upper: { type: 'boolean' },
      x: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: './lower' },
        properties: { x: { const: 5, minimum: 5 } },
      },
      {
        controls: { active: './upper' },
        properties: { x: { const: 3, maximum: 3 } },
      },
    ],
  };
  const load = {
    kind: 'load',
    value: { lower: false, upper: false, x: 5 },
  } as const;
  const lower = { path: '/lower', value: true };
  const upper = { path: '/upper', value: true };
  const initial = step(schema, undefined, load);
  const selected = step(schema, initial.state, lower);
  const conflict = step(schema, selected.state, upper);
  const callback =
    conflict.state.committedCallbacks?.schemas.get('/x')?.jsonSchema;
  expect(callback).toMatchObject({ enum: [], minimum: 5, maximum: 3 });
  expect(callback).not.toHaveProperty('const');
  compareSelectedFieldHistory(schema, [load, lower, upper]);
});
