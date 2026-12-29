import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/**
 * One definition with an `active` stands for a field at one place and for a piece of the field at another. Its condition
 * hides the field there and only leaves the piece out here, although both are written at one address.
 */
const number = { type: 'number' };
type Json = Record<string, unknown>;
const object = (properties: Json, more: Json = {}): Json => ({ type: 'object', properties, ...more });

/** The object with the switches `a` and `b` that holds `p`, at several places of a form. */
const PLACES: Record<string, readonly [declare: (holder: Json) => Json, hold: (value: Json) => Json, at: string]> = {
  'in the form': [(holder) => holder, (value) => value, ''],
  'in an object': [(o) => object({ o }), (o) => ({ o }), '/o'],
  'in a row': [(items) => object({ r: { type: 'array', items } }), (row) => ({ r: [row] }), '/r/0'],
  'in a repeated row': [
    (holder) => object({ r: { type: 'array', items: { $ref: '#/$defs/H' } } }, { $defs: { H: { ...holder, properties: { ...(holder.properties as Json), r: { type: 'array', items: { $ref: '#/$defs/H' } } } } } }),
    (row) => ({ r: [{ a: 1, b: 1, r: [row] }] }),
    '/r/0/r/0',
  ],
  'in a repeated property': [
    (holder) => object({ o: { $ref: '#/$defs/H' } }, { $defs: { H: { ...holder, properties: { ...(holder.properties as Json), next: { $ref: '#/$defs/H', controls: { active: '../go === 1' } }, go: number } } } }),
    (value) => ({ o: { a: 1, b: 1, go: 1, next: value } }),
    '/o/next',
  ],
};

/** The definition is a piece of `p`, and declares `p` itself in a fragment that applies while `b` is 1. */
const FORMS: Record<string, (piece: Json, field: Json) => Json> = {
  'the definition declares it in a piece': (piece, field) =>
    object(
      { a: number, b: number, p: { ...number, allOf: [piece] } },
      { allOf: [{ controls: { active: './b === 1' }, properties: { p: field } }] },
    ),
  'the definition declares it in an alternative': (piece, field) =>
    object(
      { a: number, b: number, p: { ...number, anyOf: [piece] } },
      { oneOf: [{ controls: { active: './b === 1' }, properties: { p: field } }] },
    ),
};
/** Whether `p` shows: only the declaration that applies while `b` is 1 states a condition of the field. */
const shows = (a: number, b: number): boolean => b !== 1 || a === 1;

describe.each(Object.entries(PLACES))('a field %s', (_, [declare, hold, at]) => {
  it.each(Object.entries(FORMS))('is hidden only by its own conditions where %s', (__, create) => {
    const D = { ...number, controls: { active: '../a === 1' } };
    const own = { $ref: '#/$defs/D' };
    /** Open the form with a piece that refers to the definition of the field, or to a copy of it. */
    const open = (piece: Json, a: number, b: number) => {
      const schema = declare(create(piece, own));
      const jsonSchema = { ...schema, $defs: { ...(schema.$defs as Json), D, copy: D } };
      return nodeFromJSONSchema({
        jsonSchema: jsonSchema as AuthoredSchema,
        defaultValue: hold({ a, b, p: 4 }) as never,
      }) as FieldNode;
    };
    const turn = (root: FieldNode, value: Json) =>
      (at ? root.find(at)! : root).setValue(value as never, SetValueOption.Merge);
    for (const beside of [{}, { title: 'T' }])
      for (const [a, b] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
        const root = open({ ...own, ...beside }, a, b);
        const twin = open({ $ref: '#/$defs/copy', ...beside }, a, b);
        expect(root.find(`${at}/p`)?.value, `a ${a}, b ${b}`).toBe(shows(a, b) ? 4 : undefined);
        for (const value of [{ b: 2 }, { a: 1 }, { p: 5 }, { b: 1 }, { a: 2 }, { a: 1, b: 2 }]) {
          turn(root, value);
          turn(twin, value);
          expect(root.value, `a ${a}, b ${b}, then ${JSON.stringify(value)}`).toEqual(twin.value);
        }
      }
  });
});
