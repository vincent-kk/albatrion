import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { writeOut } from '../../../../__tests__/fixtures/writeOut';
import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const PIECE = { controls: { active: '/h === 1' }, type: 'null' };
const FIELDS = { properties: { x: NUMBER } };

const open = (p: object, value: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { h: NUMBER, p } } as AuthoredSchema,
    defaultValue: { h: 1, p: value } as never,
  }) as FieldNode;
/** Let the piece go and read what the field keeps. */
const leave = (root: FieldNode) => {
  root.find('/h')!.setValue(0 as never);
  return root.find('/p')!.value;
};

/** The values are answers of the model; the table `names-of-a-null-piece` holds the wide forms. */
describe('a field whose only type is null', () => {
  it.each([
    ['fields', FIELDS, 'object', { x: 2, q: 3 }, { q: 3 }],
    ['fields in a piece of it', { allOf: [FIELDS] }, 'object', { x: 2, q: 3 }, { q: 3 }],
    ['rows', { items: NUMBER }, 'array', [1, 2], [undefined, undefined]],
  ])('has the node of what a piece states: %s', (_, stated, type, value, left) => {
    const root = open({ allOf: [{ ...PIECE, ...stated }] }, value);
    expect(root.find('/p')!.type).toBe(type);
    expect(root.outputValue).toEqual({ h: 1 });
    expect(leave(root)).toEqual(left);
  });

  it('has the node of the piece that is the first to give children, whatever way of a shared one comes first', () => {
    const list = { ...PIECE, items: NUMBER };
    const form = {
      $defs: { Fields: FIELDS },
      type: 'object',
      properties: {
        h: NUMBER,
        p: {
          oneOf: [
            { type: 'null', allOf: [{ ...PIECE, $ref: '#/$defs/Fields' }] },
            list,
            { ...PIECE, $ref: '#/$defs/Fields' },
          ],
        },
      },
    };
    const types = [form, writeOut(form)].map(
      (jsonSchema) =>
        (nodeFromJSONSchema({ jsonSchema: jsonSchema as AuthoredSchema }) as FieldNode).find('/p')!.type,
    );
    expect(types).toEqual(['array', 'array']);
  });

  it('stays null where the piece states nothing below it', () => {
    const root = open({ allOf: [PIECE] }, { x: 2 });
    expect(root.find('/p')!.type).toBe('null');
    expect(leave(root)).toEqual({ x: 2 });
  });

  it('takes no children of an open branch that takes null alone', () => {
    const root = open({ oneOf: [{ type: 'null', ...FIELDS }] }, null);
    expect(root.find('/p')!.type).toBe('null');
    expect(root.find('/p')!.children ?? []).toHaveLength(0);
  });
});

/**
 * A definition with a piece of the type `null` comes by a way through an open alternative, where the piece bars its children, and by
 * one outside, where it narrows the field.
 */
describe('a piece that takes no container, inside an open alternative by one way and outside by another', () => {
  const when = (h: number, piece: object) => ({ controls: { active: `/h === ${h}` }, ...piece });
  const D = { $ref: '#/$defs/D' };
  const chosen = { oneOf: [{ anyOf: [when(0, D)] }] };
  const bare = { oneOf: [D] };
  const outside = { oneOf: [when(1, D)] };
  const names = { properties: { z: NUMBER, x: NUMBER } };
  /** The form with the shared definition, and the one with every way written out. */
  const openBoth = (p: object, stated: object, value: unknown) => {
    const form = {
      $defs: { D: { allOf: [{ ...PIECE, ...stated }] } },
      type: 'object',
      properties: { h: NUMBER, p },
    };
    return [form, writeOut(form)].map(
      (jsonSchema) =>
        nodeFromJSONSchema({
          jsonSchema: jsonSchema as AuthoredSchema,
          defaultValue: { h: 1, p: value } as never,
        }) as FieldNode,
    );
  };

  it.each([
    ['open first', [chosen, outside]],
    ['open last', [outside, chosen]],
  ])('takes what was loaded into its fields and rows with it: %s', (_, allOf) => {
    const object = { type: ['object', 'null'], properties: { y: NUMBER } };
    for (const [own, stated, value, type, left] of [
      [{}, FIELDS, { x: 2, q: 3 }, 'object', { q: 3 }],
      [object, FIELDS, { x: 2, q: 3, y: 1 }, 'object', { y: 1, q: 3 }],
      [{}, { items: NUMBER }, [1, 2], 'array', [undefined, undefined]],
    ] as const)
      for (const root of openBoth({ ...own, allOf }, stated, value)) {
        expect(root.find('/p')!.type).toBe(type);
        expect(leave(root)).toEqual(left);
      }
  });

  it('takes them as well where the piece lies in another piece with a condition', () => {
    const inner = { ...PIECE, ...FIELDS };
    for (const root of openBoth(
      { allOf: [chosen, outside] },
      { type: undefined, properties: { w: NUMBER }, allOf: [inner] },
      { x: 2, w: 4, q: 3 },
    ))
      expect(leave(root)).toEqual({ q: 3 });
  });

  it.each<[string, object[], string[]]>([
    ['chosen in it, outside, then the others', [chosen, outside, names], ['x', 'z']],
    ['chosen in it, the others, then outside', [chosen, names, outside], ['z', 'x']],
    ['bare in it, outside, then the others', [bare, outside, names], ['x', 'z']],
    ['outside, the others, then chosen in it', [outside, names, chosen], ['x', 'z']],
  ])('lays out its fields where the way outside stands: %s', (_, allOf, order) => {
    for (const root of openBoth({ allOf }, FIELDS, { x: 2, z: 3 }))
      expect(Object.keys(leave(root) as object)).toEqual(order);
  });

  it.each<[string, object[], string]>([
    ['before a list', [chosen, outside, { ...PIECE, items: NUMBER }], 'object'],
    ['behind a list', [chosen, { ...PIECE, items: NUMBER }, outside], 'array'],
  ])('gives the node its kind where the way outside stands: %s', (_, allOf, type) => {
    for (const root of openBoth({ allOf }, FIELDS, undefined))
      expect(root.find('/p')!.type).toBe(type);
  });
});
