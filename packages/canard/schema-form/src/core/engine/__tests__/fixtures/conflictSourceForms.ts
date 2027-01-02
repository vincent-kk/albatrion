import type { Schema } from '../step-reference/types';

/** The object route contributes a named child. */
const object = {
  type: 'object',
  properties: { x: { type: 'number' } },
} satisfies Schema;

/** The array route contributes a repeated position. */
const array = { type: 'array', items: { type: 'number' } } satisfies Schema;

/** Histories that select incompatible layouts while a field holds an object. */
export const conflictSourceForms = [
  {
    name: 'named conflict, object first',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        seed: { type: 'number' },
      },
      allOf: [object, array].map((shared, index) => ({
        controls: { active: index === 0 ? './a' : './b' },
        properties: { shared },
      })),
    },
    data: { a: true, b: false, shared: { x: 1 } },
    operations: [{ path: '/b', value: true }],
    path: '/shared',
  },
  ...[
    { order: 'object first', items: [object, array] },
    { order: 'array first', items: [array, object] },
  ].map(({ order, items }) => ({
    name: 'item conflict, ' + order,
    schema: {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: items.map((item, index) => ({
            controls: { active: index === 0 ? '../a' : '../b' },
            items: item,
          })),
        },
      },
    },
    data: { a: true, b: true, list: [{ x: 1 }] },
    operations: [],
    path: '/list/0',
  })),
];
