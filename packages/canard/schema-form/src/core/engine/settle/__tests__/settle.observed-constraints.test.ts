import { it } from 'vitest';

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
