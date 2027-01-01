import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { ArrayNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const nullable = { type: ['object', 'null'] };
/** `D` gives the items of `m` the default 2. */
const D = {
  ...nullable,
  properties: { m: { type: 'array', items: { ...number, default: 2 } } },
};
const target = { $ref: '#/$defs/D' };
/** A reference to `D` with the default 3 beside it. */
const use = {
  ...target,
  properties: { m: { type: 'array', items: { ...number, default: 3 } } },
};
const when = (active: string, piece: object) => ({
  controls: { active },
  ...piece,
});
const branch = (values: readonly number[], p: object) => ({
  properties: { kind: { ...number, enum: values }, p },
});

/** Open a form in which two ways can bring `D` to `p`. */
const open = (schema: object, load: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { D },
      ...schema,
    } as AuthoredSchema,
    defaultValue: { p: { m: [] }, ...load } as never,
  });

/** Add an item and read the default it takes. */
const readDefault = (root: ReturnType<typeof open>): unknown => {
  const list = root.find('/p/m') as ArrayNode;
  list.push();
  return list.value?.at(-1);
};

// The model gives these numbers: the table family `settings-by-way` holds the forms.
describe('a setting beside a reference, while another way brings the target again', () => {
  const pieces = {
    'a piece of the reference': {
      properties: { a: number, p: { ...use, allOf: [when('../a === 1', target)] } },
    },
    'a piece after the reference': {
      properties: {
        a: number,
        p: { ...nullable, allOf: [use, when('../a === 1', target)] },
      },
    },
    'a piece of the parent': {
      properties: { a: number, p: use },
      allOf: [when('./a === 1', { properties: { p: target } })],
    },
  };
  it.each(Object.entries(pieces))(
    'wins over the target until %s is open',
    (_, schema) => {
      const root = open(schema, { a: 0 });
      expect(readDefault(root)).toBe(3);
      root.find('/a')!.setValue(1 as never);
      expect(readDefault(root)).toBe(2);
      root.find('/a')!.setValue(0 as never);
      expect(readDefault(root)).toBe(3);
    },
  );

  // The table holds the forms as `own-pieces/default/item`.
  it.each([
    { order: 'before', a: 1, b: 0, expected: 5 },
    { order: 'before', a: 0, b: 1, expected: 2 },
    { order: 'behind', a: 1, b: 0, expected: 5 },
    { order: 'behind', a: 0, b: 1, expected: 2 },
  ])(
    'in a piece of the property applies with its own reference alone: $order the other way, a = $a, b = $b',
    ({ order, a, b, expected }) => {
      const pieced = {
        ...target,
        properties: {
          m: { type: 'array', items: { ...number, allOf: [{ default: 5 }] } },
        },
      };
      const ways = [when('../a === 1', pieced), when('../b === 1', target)];
      const root = open(
        {
          properties: {
            a: number,
            b: number,
            p: { ...nullable, allOf: order === 'before' ? ways : ways.reverse() },
          },
        },
        { a, b },
      );
      expect(readDefault(root)).toBe(expected);
    },
  );

  it('wins over a target that another branch of the tag brings', () => {
    const root = open(
      {
        properties: { kind: number },
        controls: { discriminator: 'kind' },
        oneOf: [branch([1], use), branch([2], target)],
      },
      { kind: 1 },
    );
    expect(readDefault(root)).toBe(3);
  });

  // The forms `settings-by-way/…/shared` ask the model the same.
  it.each([
    { kind: 1, expected: 3 },
    { kind: 2, expected: 2 },
    { kind: 3, expected: 2 },
  ])(
    'loses to a later branch whose condition holds as well for the value $kind',
    ({ kind, expected }) => {
      const root = open(
        {
          properties: { kind: number },
          anyOf: [
            when('./kind !== 3', { properties: { p: use } }),
            when('./kind !== 1', { properties: { p: target } }),
          ],
        },
        { kind },
      );
      expect(readDefault(root)).toBe(expected);
    },
  );
});
