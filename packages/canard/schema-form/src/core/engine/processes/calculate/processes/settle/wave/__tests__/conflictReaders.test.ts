import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
const when = (active: string, s: AuthoredSchema): AuthoredSchema => ({
  controls: { active },
  properties: { s },
});
const object = when('/on !== 1', { type: 'object', properties: { x: number } });
const list = when('/on !== 3', { type: 'array', items: number });

// Declarations without a common type show nothing at their address, so a condition reads nothing below it either. The
// Lean model gives these values.
it.each([
  ['the object first', [object, list]],
  ['the object last', [list, object]],
])(
  'shows a condition nothing below declarations in conflict, %s',
  (_, allOf) => {
    const form = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: {
          on: number,
          q: { ...number, controls: { active: '../s/x === 1' } },
        },
        allOf,
      } as AuthoredSchema,
      defaultValue: { on: 2, s: { x: 1 }, q: 9 },
    }) as FieldNode;
    expect(() => mountFieldNode(form)).toThrow('conflict');
    expect(form.outputValue).toEqual({ on: 2 });
    form.find('/on')!.setValue(3);
    expect(form.outputValue).toEqual({ on: 3, q: 9, s: { x: 1 } });
    expect(() => form.find('/on')!.setValue(2)).toThrow('conflict');
    expect(form.outputValue).toEqual({ on: 2 });
  },
);

/** Row or object whose `v` is a field while `x` is not 1, and an undeclared key otherwise. */
const row = {
  type: 'object',
  properties: { x: number },
  allOf: [{ controls: { active: './x !== 1' }, properties: { v: number } }],
};
const rows = (items: object) => ({ type: 'array', items });
const value = { x: 1, v: 7 };

/** Every result is the answer of the Lean model. */
describe('a condition reads nothing below a field that cannot read what it holds', () => {
  it('when the form opens and null alone is common to the declarations', () => {
    const form = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: {
          on: number,
          q: { ...number, controls: { active: '../s/x === 1' } },
        },
        allOf: [
          when('/on !== 1', { type: ['string', 'null'] }),
          when('/on !== 1', {
            type: ['object', 'null'],
            properties: { x: number },
          }),
        ],
      } as AuthoredSchema,
      defaultValue: { s: { x: 1 }, q: 9 },
    }) as FieldNode;
    mountFieldNode(form);
    expect(form.outputValue).toEqual({});
  });

  it.each([
    ['a row', rows(row), [value], [{ x: 1 }]],
    [
      'a row in an object',
      { type: 'object', properties: { a: rows(row) } },
      { a: [value] },
      { a: [{ x: 1 }] },
    ],
    ['a row in a row', rows(rows(row)), [[value]], [[{ x: 1 }]]],
    [
      'an object in an object',
      { type: 'object', properties: { a: row } },
      { a: value },
      { a: { x: 1 } },
    ],
  ])(
    'so %s decides anew when the conflict around it ends',
    (_title, field, loaded, last) => {
      const form = buildFieldNodeTree({
        jsonSchema: {
          type: 'object',
          properties: { on: number },
          allOf: [
            when('/on !== 3', field as AuthoredSchema),
            when('/on !== 1', { type: 'number' }),
          ],
        } as AuthoredSchema,
        defaultValue: { s: loaded },
      }) as FieldNode;
      expect(() => mountFieldNode(form)).toThrow('conflict');
      form.find('/on')!.setValue(1);
      expect(form.outputValue).toEqual({ on: 1, s: last });
    },
  );
});
