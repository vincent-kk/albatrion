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

/** Copy the definition of every reference below `$defs`, so that no two places share one. */
const copyDefinitions = ({ $defs, ...form }: Json, defined: Json): Json => {
  const copies: Json = {};
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (typeof value !== 'object' || value === null) return value;
    const each = Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, walk(inner)]));
    const name = typeof each.$ref === 'string' && each.$ref.slice('#/$defs/'.length);
    if (!name || !(name in defined)) return each;
    const copy = `copy${Object.keys(copies).length}`;
    copies[copy] = defined[name];
    return { ...each, $ref: `#/$defs/${copy}` };
  };
  return { ...(walk(form) as Json), $defs: { ...(walk($defs ?? {}) as Json), ...copies } };
};
const D = { $ref: '#/$defs/D' };
const X = { $ref: '#/$defs/X' };
const fragment = (active: string, p: Json): Json => ({ controls: { active }, properties: { p } });
/** The way to a condition passes the same condition, or two conditions are met in either order. */
const CIRCLES: Record<string, readonly Json[]> = {
  'a field and a piece of it': [fragment('./b === 1', { ...D, allOf: [D] })],
  'a piece and a piece of that': [fragment('./b === 1', { ...number, allOf: [{ ...D, allOf: [D] }] })],
  'three pieces deep': [fragment('./b === 1', { ...D, allOf: [{ ...X, allOf: [{ ...D, allOf: [X] }] }] })],
  'two pieces in opposite order': [
    fragment('./b === 1', { ...number, allOf: [{ ...X, allOf: [D] }, { ...D, allOf: [X] }] }),
  ],
  'two fields in opposite order, under two conditions': [
    fragment('./b === 1', { ...X, allOf: [D] }),
    fragment('./c === 1', { ...D, allOf: [X] }),
  ],
  'two pieces in opposite order, under two conditions': [
    fragment('./b === 1', { ...number, allOf: [{ ...X, allOf: [D] }] }),
    fragment('./c === 1', { ...number, allOf: [{ ...D, allOf: [X] }] }),
  ],
};

describe.each(Object.entries(PLACES))('conditions that meet each other %s', (_, [declare, hold, at]) => {
  it.each(Object.entries(CIRCLES))('decide as those of separate definitions do: %s', (__, allOf) => {
    // Each condition throws when it is asked while no fragment that leads to it applies.
    const guard = (name: string) => `(../b === 1 || ../c === 1 ? { v: ../${name} } : undefined).v === 1`;
    const defined = {
      D: { ...number, default: 3, controls: { active: guard('a') } },
      X: { ...number, default: 5, controls: { active: guard('d') } },
    };
    const names = { a: number, b: number, c: number, d: number };
    const schema = declare(object(names, { allOf }));
    const open = (jsonSchema: Json, value: Json) =>
      nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema, defaultValue: hold(value) as never }) as FieldNode;
    const shared = { ...schema, $defs: { ...(schema.$defs as Json), ...defined } };
    const values = [1, 2].flatMap((a) => [1, 2].flatMap((b) => [1, 2].flatMap((c) => [1, 2].map((d) => ({ a, b, c, d })))));
    for (const value of values) {
      const root = open(shared, value);
      const twin = open(copyDefinitions(schema, defined), value);
      expect(root.value, JSON.stringify(value)).toEqual(twin.value);
      for (const next of [{ b: 2 }, { a: 1 }, { d: 1 }, { c: 1 }, { b: 1 }, { d: 2 }, { a: 2 }, { b: 2, c: 2 }]) {
        for (const each of [root, twin])
          (at ? each.find(at)! : each).setValue(next as never, SetValueOption.Merge);
        expect(root.value, `${JSON.stringify(value)}, then ${JSON.stringify(next)}`).toEqual(twin.value);
      }
    }
  });
});

describe.each(Object.entries(PLACES))('a condition in a fragment that is closed %s', (_, [declare, hold, at]) => {
  /** The definition stands outside of the fragment too, so its own condition is decided while the fragment is closed. */
  it.each<[name: string, p: Json]>([
    ['a definition', { ...D, allOf: [X] }],
    ['a piece of its own', { ...D, allOf: [{ controls: { active: '(../b === 1 ? { v: 1 } : undefined).v === 1' }, default: 5 }] }],
    ['a definition two steps below', { ...D, allOf: [{ ...D, allOf: [X] }] }],
  ])('is not asked where %s stands below a definition that applies', (__, inside) => {
    const defined = {
      D: { ...number, controls: { active: '../a === 1' } },
      X: { ...number, default: 5, controls: { active: '(../b === 1 ? { v: 1 } : undefined).v === 1' } },
    };
    const p = { ...number, allOf: [D] };
    const schema = declare(object({ a: number, b: number, p }, { allOf: [fragment('./b === 1', { ...number, allOf: [inside] })] }));
    for (const [a, b] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
      const [root, twin] = [{ ...schema, $defs: { ...(schema.$defs as Json), ...defined } }, copyDefinitions(schema, defined)].map(
        (form) => nodeFromJSONSchema({ jsonSchema: form as AuthoredSchema, defaultValue: hold({ a, b }) as never }) as FieldNode,
      );
      expect(root.value, `a ${a}, b ${b}`).toEqual(twin.value);
      for (const next of [{ b: 2 }, { a: 1 }, { b: 1 }, { a: 2 }, { b: 2 }, { a: 1 }]) {
        for (const each of [root, twin])
          (at ? each.find(at)! : each).setValue(next as never, SetValueOption.Merge);
        expect(root.value, `a ${a}, b ${b}, then ${JSON.stringify(next)}`).toEqual(twin.value);
      }
    }
  });
});

it('keeps what a hidden object was loaded with where its definition is a piece of another field', () => {
  const inner = (more: Json) => object({ x: object({ x: number, y: number }) }, more);
  const defined = { D: inner({ controls: { active: '../b === 1' } }) };
  // The piece stands first, so that the objects below the definition are compiled for it.
  const uses = { p: { type: 'object', allOf: [{ allOf: [D] }] }, q: D };
  for (const names of [['p', 'q'], ['q', 'p']] as const) {
    const schema = object({ b: number, ...Object.fromEntries(names.map((name) => [name, uses[name]])) });
    for (const form of [{ ...schema, $defs: defined }, copyDefinitions(schema, defined)]) {
      const root = nodeFromJSONSchema({
        jsonSchema: form as AuthoredSchema,
        defaultValue: { b: 2, q: { x: { x: 7, y: 8 } } } as never,
      }) as FieldNode;
      expect(root.value).toEqual({ b: 2 });
      root.find('/b')!.setValue(1 as never);
      expect(root.value, JSON.stringify(form)).toEqual({ b: 1, q: { x: { x: 7, y: 8 } } });
    }
  }
});
