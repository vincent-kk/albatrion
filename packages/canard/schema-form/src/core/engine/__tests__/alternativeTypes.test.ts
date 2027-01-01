import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption, buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/**
 * The types of all declarations that apply restrict a field, also those of an alternative that gives no settings because the
 * field has another shape. The expected values are the answers of the model.
 */
type Json = Record<string, unknown>;
const number = { type: 'number' };
const text = { type: 'string' };
const both = { type: ['number', 'string'] };
const nullable = { type: ['number', 'null'] };
const container = { type: 'object', properties: { x: number } };
/** Declares `p` in a fragment that applies while `a` is 1. */
const chosen = (p: Json) => ({ controls: { active: './a === 1' }, properties: { p } });
const open = (p: Json) => ({ properties: { p } });

/** The ways to write the declaration of an alternative. */
const spell = (p: Json): Record<string, Json> => ({
  inline: p,
  'by a reference': { $ref: '#/$defs/target' },
  'in an allOf': { allOf: [p] },
  'in an allOf, by a reference': { allOf: [{ $ref: '#/$defs/target' }] },
});
/** Where the object with the fragments stands. */
const PLACES: Record<string, readonly [declare: (holder: Json) => Json, hold: (value: Json) => Json, at: string]> = {
  'in the form': [(holder) => holder, (value) => value, ''],
  'in a row': [
    (items) => ({ type: 'object', properties: { r: { type: 'array', items } } }),
    (row) => ({ r: [row] }),
    '/r/0',
  ],
};

/**
 * The alternative, what stands beside it, the value of `p`, what `p` shows of it while `a` is 2 and while it is 1, and whether
 * the types have nothing in common then.
 */
const CASES: readonly [name: string, alternative: Json, beside: Json, given: unknown, off: unknown, on: unknown, isConflict?: true][] = [
  ['a text beside a chosen number', text, { allOf: [chosen(number)] }, 't', 't', undefined, true],
  ['a number beside a chosen text', number, { allOf: [chosen(text)] }, 4, 4, undefined, true],
  ['a number beside a chosen object', number, { allOf: [chosen(container)] }, 4, 4, undefined, true],
  ['an object beside a chosen number', container, { allOf: [chosen(number)] }, { x: 7 }, { x: 7 }, undefined, true],
  ['a number beside a chosen number or text', number, { allOf: [chosen(both)] }, 't', undefined, undefined],
  ['a number beside a chosen number or text', number, { allOf: [chosen(both)] }, 4, 4, 4],
  ['a number beside a chosen nullable number', number, { allOf: [chosen(nullable)] }, null, undefined, undefined],
  ['a nullable number beside a chosen number', nullable, { allOf: [chosen(number)] }, null, null, undefined],
  ['a number beside `properties` with both', number, { properties: { p: both } }, 't', undefined, undefined],
  ['a number beside `properties` with both', number, { properties: { p: both } }, 4, 4, 4],
  ['a number beside another that can be null', number, { anyOf: [open(nullable)] }, null, undefined, undefined],
  ['a number beside another number and a chosen object', number, { allOf: [chosen(container)], anyOf: [open(number)] }, 4, 4, undefined, true],
  ['a text beside another text and a chosen number', text, { allOf: [chosen(number)], anyOf: [open(text)] }, 't', 't', undefined, true],
];

describe.each(Object.entries(PLACES))('the types of a field %s', (_, [declare, hold, at]) => {
  it.each(CASES)('count %s: case %#', (__, alternative, beside, given, off, on, isConflict) => {
    for (const [spelling, p] of Object.entries(spell(alternative))) {
      const { properties, ...fragments } = beside as { properties?: Json };
      const holder = { type: 'object', properties: { a: number, ...properties }, ...fragments, oneOf: [open(p)] };
      const root = nodeFromJSONSchema({
        jsonSchema: { ...declare(holder), $defs: { target: alternative } } as AuthoredSchema,
        defaultValue: hold({ a: 2, p: given }) as never,
      }) as FieldNode;
      const check = (step: string, shown: unknown) => {
        const field = root.find(`${at}/p`)!;
        expect(field.value, `${spelling}, ${step}`).toEqual(shown);
        // What the field cannot read stays with it.
        expect(field.isMisfit, `${spelling}, ${step}`).toBe(shown === undefined);
      };
      const turn = (a: number) => root.find(`${at}/a`)!.setValue(a as never);
      check('off', off);
      if (isConflict)
        expect(() => turn(1), spelling).toThrow(expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }));
      else turn(1);
      check('on', on);
      turn(2);
      check('off again', off);
    }
  });
});

it.each([
  ['a text or null', { anyOf: [text, { type: 'null' }] }, [['t', 't'], [null, null]]],
  ['a number or a text', { oneOf: [number, text] }, [[4, 4], ['t', 't']]],
  ['both, with branches for both', { ...both, oneOf: [number, text] }, [[4, 4], ['t', 't']]],
  ['both, with a branch for one of them', { ...both, oneOf: [number] }, [[4, 4], ['t', undefined]]],
  ['one keyword in the field and in its reference, each on its own', { $ref: '#/$defs/either', anyOf: [text] }, [['t', 't'], [null, undefined]]],
])('unites the alternatives of one keyword and meets the rest: %s', (_, p, values) => {
  for (const [given, shown] of values) {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { p }, $defs: { either: { type: ['string', 'null'], anyOf: [text, { type: 'null' }] } } } as AuthoredSchema,
      defaultValue: { p: given } as never,
    }) as FieldNode;
    expect(root.find('/p')!.value).toBe(shown);
  }
});

it('asks for no type of an alternative below a fragment that does not apply', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, p: number },
      allOf: [{ controls: { active: './a === 2' }, oneOf: [open({ ...both }), open(text)] }],
    } as AuthoredSchema,
    defaultValue: { a: 1, p: 4 } as never,
  }) as FieldNode;
  expect(root.find('/p')!.value).toBe(4);
  expect(() => root.find('/a')!.setValue(2 as never)).toThrow();
  expect(root.find('/p')!.value).toBeUndefined();
  root.find('/a')!.setValue(1 as never);
  expect(root.find('/p')!.value).toBe(4);
});

it('narrows a number to an integer beside an alternative that states one', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, p: number },
      allOf: [{ controls: { active: './a === 1' }, oneOf: [open({ type: 'integer' })] }],
    } as AuthoredSchema,
    defaultValue: { a: 2, p: 4 } as never,
  }) as FieldNode;
  const field = root.find('/p')!;
  expect(field.jsonSchema).toMatchObject({ type: 'number' });
  root.find('/a')!.setValue(1 as never);
  expect(field.value).toBe(4);
  expect(field.jsonSchema).toMatchObject({ type: ['integer'] });
});

/** Fields whose own alternatives offer types, beside a piece from the object that states another set of them. */
const none = { type: 'null' };
const OWN: readonly [name: string, field: Json, piece: Json, values: readonly (readonly [given: unknown, shown: unknown])[]][] = [
  ['a text or null, beside a text', { anyOf: [text, none] }, text, [['t', 't'], [null, undefined]]],
  ['a text or null, beside a number or null', { anyOf: [text, none] }, nullable, [['t', undefined], [null, null]]],
  ['a number or a text, beside a nullable number', { oneOf: [number, text] }, nullable, [[4, 4], [null, undefined], ['t', undefined]]],
  ['a text or null as a branch with parts', { anyOf: [{ allOf: [text] }, { anyOf: [none] }] }, text, [['t', 't'], [null, undefined]]],
  ['both keywords, which meet', { oneOf: [number, text], anyOf: [text, none] }, { type: ['number', 'string', 'null'] }, [['t', 't'], [4, '4'], [null, undefined]]],
  ['a piece that a condition chooses inside a branch narrows that one', { anyOf: [{ ...both, allOf: [{ ...number, controls: { active: '../b === 1' } }] }, none] }, { type: ['number', 'string', 'null'] }, [['t', undefined], [4, 4], [null, null]]],
  ['a branch that takes any value restricts nothing', { type: ['string', 'null'], anyOf: [{ title: 'any' }, none] }, { type: ['string', 'null'] }, [['t', 't'], [null, null]]],
  ['its own `type` meets them too', { type: ['number', 'string', 'null'], oneOf: [number, none] }, { type: ['number', 'string'] }, [['t', undefined], [4, 4], [null, undefined]]],
];
/** The ways to bring the field and the piece to one address. */
const BESIDE: Record<string, (field: Json, piece: Json) => Json> = {
  'the piece always applies': (p, piece) => ({ properties: { p }, allOf: [open(piece)] }),
  'the piece stands below a condition, as an alternative': (p, piece) => ({ properties: { p }, allOf: [{ controls: { active: './a === 1' }, oneOf: [open(piece)] }] }),
  'a condition chooses the piece': (p, piece) => ({ properties: { p }, allOf: [chosen(piece)] }),
  'the field is an alternative': (p, piece) => ({ oneOf: [open(p)], allOf: [chosen(piece)] }),
  'the field stands behind a reference': (p, piece) => ({ properties: { p: { $ref: '#/$defs/own' } }, allOf: [chosen(piece)], $defs: { own: p } }),
};

describe.each(Object.entries(BESIDE))('the types a field offers with alternatives, when %s', (_, write) => {
  it.each(OWN)('meet the others as one: %s', (__, field, piece, values) => {
    for (const [given, shown] of values) {
      const { properties, ...rest } = write(field, piece) as { properties?: Json };
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, b: number, ...properties }, ...rest } as AuthoredSchema,
        defaultValue: { a: 1, b: 1, p: given } as never,
      }) as FieldNode;
      expect(root.find('/p')!.value, JSON.stringify(given)).toBe(shown);
    }
  });
});

it('lets the alternatives of an alternative restrict the declaration beside it', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p: nullable }, oneOf: [open({ anyOf: [number] })] } as AuthoredSchema,
    defaultValue: { p: null } as never,
  }) as FieldNode;
  expect(root.find('/p')!.value).toBeUndefined();
  root.find('/p')!.setValue(4 as never);
  expect(root.find('/p')!.value).toBe(4);
});

it.each([
  ['a text', { oneOf: [text] }, container, 't'],
  ['a number or a text', { anyOf: [number, text] }, container, 't'],
  ['a number or a text', { anyOf: [number, text] }, container, 4],
  ['a text in parts', { allOf: [{ oneOf: [text, none] }] }, { type: 'array', items: number }, 't'],
])('takes the kind of the field from its own alternatives alone: %s', (_, field, piece, given) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number },
      allOf: [chosen(piece)],
      oneOf: [open(field)],
    } as AuthoredSchema,
    defaultValue: { a: 2, p: given } as never,
  }) as FieldNode;
  expect(root.find('/p')!.value).toBe(given);
  expect(root.find('/p')!.strategy).toBe('terminal');
  expect(() => root.find('/a')!.setValue(1 as never)).toThrow(expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }));
  expect(root.find('/p')!.value).toBeUndefined();
  root.find('/a')!.setValue(2 as never);
  expect(root.find('/p')!.value).toBe(given);
});

it('refuses a field with a branch that refers back to it, whose types would depend on themselves', () => {
  const jsonSchema = {
    type: 'object',
    properties: { a: number, p: { anyOf: [text, { $ref: '#/properties/p' }] } },
    allOf: [chosen({ type: ['string', 'null'] })],
  } as AuthoredSchema;
  expect(() => nodeFromJSONSchema({ jsonSchema })).toThrow(
    expect.objectContaining({ code: FormErrorCode.CircularFragment }),
  );
});

it.each([
  ['by two pieces in turn', { allOf: [chosen({ oneOf: [text] }), { controls: { active: './a === 2' }, properties: { p: number } }] }, 't', 5],
  ['by a list and a piece in turn', { allOf: [chosen({ anyOf: [text, none] }), { controls: { active: './a === 2' }, properties: { p: nullable } }] }, null, 5],
])('shows a field without a type of its own that is given one %s', (_, fragments, given, other) => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { a: number, p: { title: 'P' } }, ...fragments } as AuthoredSchema,
    defaultValue: { a: 1, p: given } as never,
  }) as FieldNode;
  expect(root.find('/p')).toMatchObject({ value: given, type: 'string' });
  root.find('/a')!.setValue(2 as never);
  root.find('/p')!.setValue(other as never);
  expect(root.find('/p')).toMatchObject({ value: other, type: 'number' });
  root.find('/a')!.setValue(1 as never);
  expect(root.find('/p')).toMatchObject({ value: String(other), type: 'string' });
});

describe('a field to which no declaration with a type applies', () => {
  const untyped = { title: 'untyped' };
  /** What brings the field without a type, beside a piece that a condition chooses and that states a number. */
  const HOLDERS: Record<string, Json> = {
    'its `properties` entry': { properties: { a: number, p: untyped } },
    'an alternative': { properties: { a: number }, oneOf: [open(untyped)] },
    'an alternative, by a reference': { properties: { a: number }, oneOf: [open({ $ref: '#/$defs/plain' })] },
  };
  it.each(Object.entries(HOLDERS))('shows the value as it came: %s', (_, holder) => {
    for (const given of ['t', '5', 4, null, true]) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', ...holder, allOf: [chosen(number)], $defs: { plain: untyped } } as AuthoredSchema,
        defaultValue: { a: 2, p: given } as never,
      }) as FieldNode;
      const field = () => root.find('/p')!;
      expect(field().value).toBe(given);
      expect(field().isMisfit).toBe(false);
      expect(field().type).toBe('number');
      root.find('/a')!.setValue(1 as never);
      expect(field().value).toBe(given === '5' ? 5 : given === true ? 1 : given === 4 ? 4 : undefined);
      root.find('/a')!.setValue(2 as never);
      expect(field().value).toBe(given);
    }
  });

  it('keeps an own alternative and a type that applies as restrictions, and a literal as none', () => {
    for (const [p, shown] of [[{ enum: ['x', 'y'] }, { x: 1 }], [{ anyOf: [text] }], [{ allOf: [text] }]] as const) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, p }, allOf: [chosen({ title: 'more' })] } as AuthoredSchema,
        defaultValue: { a: 2, p: { x: 1 } } as never,
      }) as FieldNode;
      expect(root.find('/p')!.value).toEqual(shown);
    }
  });
});

it('shows the input of a stated type while it applies, not that of literals of another kind', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, p: { enum: [3, 5], allOf: [{ ...text, controls: { active: '../a === 1' } }] } },
    } as AuthoredSchema,
    defaultValue: { a: 0, p: 5 } as never,
  }) as FieldNode;
  const read = () => [root.find('/p')!.type, root.find('/p')!.value];
  expect(read()).toEqual(['number', 5]);
  root.find('/a')!.setValue(1 as never);
  expect(read()).toEqual(['string', '5']);
  root.find('/a')!.setValue(0 as never);
  expect(read()).toEqual(['number', 5]);
});

it('restricts nothing with the open branches of a keyword in which a condition or a tag chooses', () => {
  const object = (more: Json) => ({ type: 'object', ...more });
  const kind = (value: string, more: Json) => object({ properties: { kind: { type: 'string', const: value }, ...more } });
  const FIELDS: readonly [field: Json, values: readonly unknown[]][] = [
    [{ type: ['string', 'null'], anyOf: [{ ...text, controls: { active: '../a === 1' } }, none] }, ['t']],
    [{ type: ['string', 'null'], anyOf: [{ ...text, controls: { active: '../a === 2' } }, none] }, ['t', null]],
    [{ type: ['object', 'null'], controls: { discriminator: 'kind' }, oneOf: [kind('x', { u: number }), kind('y', { w: number }), none] }, [{ kind: 'x', u: 3 }, { kind: 'z' }, {}, null]],
    [{ type: ['object', 'null'], properties: { kind: text }, oneOf: [{ ...object({ properties: { u: number } }), controls: { active: './kind === "x"' } }, none] }, [{ kind: 'x', u: 3 }, { kind: 'z' }, null]],
  ];
  for (const [p, values] of FIELDS)
    for (const given of values) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, p } } as AuthoredSchema,
        defaultValue: { a: 1, p: given } as never,
      }) as FieldNode;
      expect(root.find('/p')!.value, JSON.stringify(given)).toEqual(given);
      expect(root.find('/p')!.isMisfit, JSON.stringify(given)).toBe(false);
    }
});

it('ends at the limit of the waves where a child gives the field around it a type that ends the child', () => {
  // `k` shows only in an object, and while it is 1 the object may only be null. The model does not settle it either.
  expect(() =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { p: { type: ['object', 'null'], properties: { k: number }, anyOf: [{ ...none, controls: { active: './k === 1' } }, { type: 'object', properties: { x: number } }] } },
      } as AuthoredSchema,
      defaultValue: { p: { k: 1, x: 3 } } as never,
    }),
  ).toThrow(/budget exceeded/);
});

it('still restricts by a chosen branch and by a keyword of open branches beside it', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, p: { type: ['number', 'string', 'null'], anyOf: [{ ...text, controls: { active: '../a === 1' } }, none], oneOf: [text, none] } },
    } as AuthoredSchema,
    defaultValue: { a: 2, p: 4 } as never,
  }) as FieldNode;
  const field = root.find('/p')!;
  expect(field.value).toBe('4');
  field.setValue(null as never);
  expect(field.value).toBeNull();
  root.find('/a')!.setValue(1 as never);
  expect(field.value).toBeUndefined();
  expect(field.isMisfit).toBe(true);
});

it('reports at the load a field whose type suits none of its branches, and opens the form', () => {
  const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties: { a: number, p: { ...number, anyOf: [text] } } } as AuthoredSchema });
  expect(() => mountFieldNode(root, { a: 1, p: 4 })).toThrow(expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }));
  expect(root.find('/p')).toMatchObject({ value: undefined, isMisfit: true, type: 'number' });
  root.find('/a')!.setValue(2 as never);
  expect(root.value).toEqual({ a: 2 });
});

it.each<[string, Json]>([
  ['a piece', { allOf: [number, { title: 'on', controls: { active: '../a === 1' } }] }],
  ['a piece beside a reference', { $ref: '#/$defs/D', allOf: [{ title: 'on', controls: { active: '../a === 1' } }] }],
  ['the field', { allOf: [number], controls: { active: '../a !== 2' } }],
])('gives a field the node of the type that always applies, whatever its structure implies, with a condition on %s', (_, own) => {
  for (const implied of [{ items: number }, { properties: { x: number } }, { enum: ['x', 'y'] }]) {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { a: number, p: { ...implied, ...own } }, $defs: { D: number } } as AuthoredSchema,
      defaultValue: { a: 0, p: 1 } as never,
    }) as FieldNode;
    const read = () => [root.find('/p')!.type, root.find('/p')!.value];
    expect(read()).toEqual(['number', 1]);
    root.find('/a')!.setValue(1 as never);
    expect(read()).toEqual(['number', 1]);
  }
});

it.each<[string, Json, Json, string | undefined, unknown, unknown]>([
  ['an object by its fields', { properties: { x: { ...number, default: 1 } } }, { enum: [6] }, 'number', { x: 1 }, 6],
  // Null has no input, so nothing else can show while it is alone.
  ['an object by its type', { ...container, default: {} }, { const: null }, undefined, {}, undefined],
  ['a list by its type', { type: 'array', items: number, default: [] }, { const: 'a' }, 'string', [], undefined],
  ['a list by its rows', { items: number, default: [] }, { enum: ['a'] }, 'string', [], 6],
])('gives a field the node of %s while it applies, whatever literal stands beside it and whichever comes first', (_, piece, literal, alone, filled, whole) => {
  const chosen = { ...piece, controls: { active: '../a === 1' } };
  const { type } = nodeFromJSONSchema({ jsonSchema: { type: 'object', properties: { p: piece } } as AuthoredSchema }).find('/p')!;
  for (const p of [{ ...literal, allOf: [chosen] }, { allOf: [chosen, literal] }, { allOf: [literal, chosen] }, { $ref: '#/$defs/L', allOf: [chosen] }]) {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { a: number, p }, $defs: { L: literal } } as AuthoredSchema,
      defaultValue: { a: 1 } as never,
    }) as FieldNode;
    const read = () => [root.find('/p')!.type, root.find('/p')!.value];
    expect(read()).toEqual([type, filled]);
    root.find('/a')!.setValue(0 as never);
    root.find('/p')!.setValue(6 as never);
    expect(read()).toEqual([alone ?? type, 6]);
    root.find('/a')!.setValue(1 as never);
    expect(read()).toEqual([type, whole]);
  }
});

it.each<[string, Json, unknown]>([
  ['object', { properties: { x: number } }, { x: 1 }],
  ['array', { items: number }, [4]],
])('gives the children of an %s their values back when a type with a condition leaves, wherever it was written', (kind, structure, given) => {
  const piece = { ...number, controls: { active: '/a === 1' } };
  const around = { controls: piece.controls, properties: { p: number } };
  const forms: Json[] = [
    { properties: { a: number, p: { allOf: [piece, structure] } } },
    { properties: { a: number, p: { ...structure, allOf: [piece] } } },
    { properties: { a: number }, allOf: [around, { properties: { p: structure } }] },
    { properties: { a: number }, allOf: [{ properties: { p: structure } }, around] },
  ];
  for (const form of forms) {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', ...form } as AuthoredSchema,
      defaultValue: { a: 1, p: given } as never,
    }) as FieldNode;
    expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual(['number', undefined]);
    root.find('/a')!.setValue(0 as never);
    expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual([kind, given]);
  }
});

it.each<[string, Json, unknown, unknown]>([
  ['fields', { properties: { x: number } }, { x: 1 }, {}],
  ['rows', { items: number }, [4], [undefined]],
  ['positions', { prefixItems: [number] }, [4], [undefined]],
])('gives a field the node of the %s that a branch without a type states, unless a piece with a condition states a type', (_, branch, given, emptied) => {
  const own = nodeFromJSONSchema({ jsonSchema: { type: 'object', properties: { p: branch } } as AuthoredSchema }) as FieldNode;
  const { type: kind } = own.find('/p')!;
  for (const said of [none, number, { const: 5 }]) {
    const piece = { ...said, controls: { active: '/a === 1' } };
    for (const p of [{ anyOf: [{ ...branch, allOf: [piece] }] }, { allOf: [piece], oneOf: [branch] }, { allOf: [{ anyOf: [branch] }, piece] }]) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, r: { type: 'array', items: { type: 'object', properties: { p } } } } } as AuthoredSchema,
        // The row arrives while the piece applies.
        defaultValue: { a: 1, r: [{ p: given }] } as never,
      }) as FieldNode;
      const isTyped = 'type' in said;
      expect([root.find('/r/0/p')!.type, root.find('/r/0/p')!.value]).toEqual([said === number ? 'number' : kind, isTyped ? undefined : given]);
      root.find('/a')!.setValue(0 as never);
      // A type in the branch keeps the branch from declaring the names that arrive with it, so they go with it.
      const isBarred = isTyped && !('allOf' in p);
      expect([root.find('/r/0/p')!.type, root.find('/r/0/p')!.value]).toEqual([kind, isBarred ? emptied : given]);
    }
  }
});

it.each<[string, Json, unknown]>([
  ['an object', { type: ['object', 'null'], properties: { x: number } }, { x: 1 }],
  ['a list', { type: ['array', 'null'], items: number }, [4]],
])('keeps the node of %s that only a branch gives while a piece in the branch takes its type away', (_, branch, given) => {
  for (const type of ['null', 'number']) {
    const piece = { type, controls: { active: '../a === 1' } };
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { a: number, p: { anyOf: [{ ...branch, allOf: [piece] }] } } } as AuthoredSchema,
      defaultValue: { a: 0, p: given } as never,
    }) as FieldNode;
    const field = root.find('/p')!;
    const { type: kind } = field;
    expect(field.value).toEqual(given);
    if (type === 'null') root.find('/a')!.setValue(1 as never);
    else expect(() => root.find('/a')!.setValue(1 as never)).toThrow(expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }));
    expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual([kind, undefined]);
    root.find('/a')!.setValue(0 as never);
    expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual([kind, given]);
  }
});

it.each<[string, Json]>([
  ['a type that always applies excludes', { allOf: [both] }],
  ['the types of the branches exclude', { oneOf: [text, number] }],
])('gives a field the node of its literal beside a container that %s', (_, { allOf: always = [], ...beside }) => {
  const when = (active: string, piece: Json) => ({ ...piece, controls: { active } });
  const literal = { enum: [5] };
  const fields = { properties: { x: number } };
  const pieces: Json[] = [
    { allOf: [literal, when('/a === 1', fields)] },
    { allOf: [when('/a === 1', fields), literal] },
    { allOf: [literal, fields] },
    { allOf: [when('/b === 1', literal), when('/a === 1', fields)] },
    { ...literal, ...fields },
    { ...literal, allOf: [{ items: number }] },
    { ...literal, allOf: [{ anyOf: [when('/a === 1', fields)] }] },
    // Beside a `oneOf` of scalars the form is refused, because the two keywords share no kind.
    ...(beside.oneOf ? [] : [{ ...literal, anyOf: [fields] }]),
  ];
  for (const { allOf = [], ...own } of pieces)
    for (const controls of [{}, { controls: { active: '../b === 1' } }]) {
      // A type before the literal decides the node itself, with a container or without one.
      const p = { ...own, ...beside, ...controls, allOf: [...(allOf as Json[]), ...(always as Json[])] };
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, b: number, p } } as AuthoredSchema,
        defaultValue: { a: 0, b: 1, p: '5' } as never,
      }) as FieldNode;
      expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual(['number', '5']);
      root.find('/a')!.setValue(1 as never);
      expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual(['number', '5']);
    }
});

it.each<[string, Json, unknown]>([
  ['an object by its structure', { properties: { x: number } }, { x: 1 }],
  ['an object by its type', container, { x: 1 }],
  ['a list', { items: number }, [4]],
  ['a number', number, 4],
])('keeps the node of %s under a condition beside a piece that allows null alone, whichever comes first', (_, piece, given) => {
  const when = (active: string, said: Json) => ({ ...said, controls: { active } });
  const empty = when('/b === 1', none);
  const filled = when('/a === 1', piece);
  const shapes: [Json, Json?][] = [
    [{ allOf: [empty, filled] }],
    [{ allOf: [filled, empty] }],
    [{ allOf: [empty] }, { allOf: [filled] }],
    [{ allOf: [filled] }, { allOf: [empty] }],
  ];
  const { type: kind } = (nodeFromJSONSchema({ jsonSchema: { type: 'object', properties: { p: piece } } as AuthoredSchema }) as FieldNode).find('/p')!;
  for (const [p, again] of shapes) {
    const holder = { type: 'object', properties: { p }, ...(again && { allOf: [{ properties: { p: again } }] }) };
    const forms: [Json, Json, string][] = [
      [{ q: { ...holder, controls: { active: '../c === 1' } } }, { q: { p: given } }, '/q/p'],
      [{ q: { $ref: '#/$defs/N' } }, { q: { c: 1, next: { p: given } } }, '/q/next/p'],
    ];
    for (const [properties, value, at] of forms) {
      const next = { $ref: '#/$defs/N', controls: { active: '../c === 1' } };
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { a: number, b: number, c: number, ...properties },
          $defs: { N: { ...holder, properties: { p, c: number, next } } },
        } as AuthoredSchema,
        defaultValue: { a: 0, b: 0, c: 1, ...value } as never,
      }) as FieldNode;
      expect([root.find(at)!.type, root.find(at)!.value]).toEqual([kind, given]);
      root.find('/b')!.setValue(1 as never);
      expect([root.find(at)!.type, root.find(at)!.value]).toEqual([kind, undefined]);
    }
  }
});

it('merges an object into the one that a field without a type shows, from the form and at the field alike', () => {
  const merged = (patch: Json, path: string) => {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { p: { enum: [1, 2] } } } as AuthoredSchema,
      defaultValue: { p: { x: 3 } } as never,
    }) as FieldNode;
    root.find(path)!.setValue(patch as never, SetValueOption.Merge);
    return root.value;
  };
  expect(merged({ p: { y: 1 } }, '')).toEqual({ p: { x: 3, y: 1 } });
  expect(merged({ y: 1 }, '/p')).toEqual({ p: { x: 3, y: 1 } });
  expect(merged({}, '/p')).toEqual({ p: { x: 3 } });
});

it('starts an empty row as the container that its alternatives leave', () => {
  const object = { type: 'object', properties: { x: number } };
  const push = (items: Json) => {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { r: { type: 'array', items } } } as AuthoredSchema,
      defaultValue: { r: [] } as never,
    }) as FieldNode;
    (root.find('/r') as unknown as { push(): void }).push();
    return root.find('/r')!.value;
  };
  expect(push({ ...object, anyOf: [object, none] })).toEqual([{}]);
  expect(push({ oneOf: [object, none] })).toEqual([undefined]);
  expect(push({ type: ['object', 'null'], properties: { x: number }, oneOf: [object] })).toEqual([{}]);
});

describe('a branch with a literal `active: true`', () => {
  const always = { controls: { active: true } };
  it('is open, so its settings do not count beside another declaration of the field', () => {
    const branch = { ...always, properties: { p: { ...number, default: 7 } } };
    for (const [beside, shown] of [
      [{ properties: { a: number, p: number }, oneOf: [branch] }, undefined],
      [{ properties: { a: number }, oneOf: [branch, open({ ...number, default: 9 })] }, undefined],
      [{ properties: { a: number }, oneOf: [branch] }, 7],
    ] as const) {
      const root = nodeFromJSONSchema({ jsonSchema: { type: 'object', ...beside } as AuthoredSchema, defaultValue: { a: 1 } as never }) as FieldNode;
      expect(root.find('/p')!.value).toBe(shown);
    }
  });

  it('is open in the field itself, so it unites with the others', () => {
    for (const given of ['t', null]) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { p: { type: ['string', 'null'], anyOf: [{ ...text, ...always }, none] } } } as AuthoredSchema,
        defaultValue: { p: given } as never,
      }) as FieldNode;
      expect(root.find('/p')!.value).toBe(given);
    }
  });
});

it('spells `null` in the type list, as it is written, where a type in an open alternative takes no part', () => {
  const D0 = number;
  const D1 = { allOf: [{ $ref: '#/$defs/D0', controls: { active: '/b === 1' } }] };
  const D2 = {
    type: ['string', 'null'],
    anyOf: [{ $ref: '#/$defs/D1' }, { $ref: '#/$defs/D1', controls: { active: '/a === 1' } }],
  };
  const p = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, b: number, p: { $ref: '#/$defs/D2' } },
      $defs: { D0, D1, D2 },
    } as AuthoredSchema,
    defaultValue: { b: 1 } as never,
  }).find('/p')!;
  expect(p.jsonSchema).toHaveProperty('type', ['string', 'null']);
  expect(p.jsonSchema).not.toHaveProperty('nullable');
});

describe('the node of a field whose types stand under conditions', () => {
  const when = (condition: string, piece: Json) => ({ controls: { active: condition }, ...piece });
  const openField = (schema: Json, value: Json) =>
    (nodeFromJSONSchema({ jsonSchema: { type: 'object', ...schema } as AuthoredSchema, defaultValue: value as never }) as FieldNode).find('/p')!;

  it('is that of its literals where types under one condition leave no container', () => {
    const p = { enum: [6], allOf: [when('/a === 1', { allOf: [{ type: 'object' }, number] })] };
    const field = openField({ properties: { a: number, p } }, { a: 0, p: 6 });
    expect([field.type, field.value]).toEqual(['number', 6]);
  });

  it('is a container once its piece applies, where only a type of an open alternative would leave none', () => {
    const p = { enum: [6], allOf: [when('/a === 1', { oneOf: [{ properties: {} }, none] })] };
    const read = (a: number) => {
      const field = openField({ properties: { a: number, p } }, { a, p: 6 });
      return [field.type, field.value];
    };
    expect([read(0), read(1)]).toEqual([['number', 6], ['object', 6]]);
  });

  it.each([
    ['object', { type: ['object', 'null'], properties: { x: number } }],
    ['array', { type: ['array', 'null'], items: number }],
  ])('is the first one that applies where a later one states an %s', (kind, later) => {
    const $defs = { first: none, second: later };
    for (const fields of [[none, later], [{ $ref: '#/$defs/first' }, { $ref: '#/$defs/second' }]]) {
      const pieces = (['./a === 1', './b === 1'] as const).map((condition, at) => when(condition, open(fields[at])));
      const read = (a: number, b: number) => openField({ $defs, properties: { a: number, b: number }, allOf: pieces }, { a, b, p: null }).type;
      expect([read(1, 1), read(1, 0), read(0, 1)]).toEqual(['null', 'null', kind]);
    }
  });

  it('reports that a list and a null by a reference conflict, beside fields by a reference', () => {
    const refer = (name: string) => open({ $ref: '#/$defs/' + name });
    const $defs = { fields: { properties: { e: number } }, none, rows: { type: 'array', items: number } };
    const allOf = [when('/a === 1', refer('fields')), when('/b === 1', refer('none')), when('/a === 1', refer('rows'))];
    const read = (b: number) => openField({ $defs, properties: { a: number, b: number }, allOf }, { a: 1, b, p: [7] }).value;
    expect(() => read(1)).toThrow('Active declarations conflict at /p');
    expect(read(0)).toEqual([7]);
  });

  const closed = (type: Json) => ({ allOf: [when('/c === 1', type)] });

  it.each<[string, Json, unknown]>([
    ['null', none, null],
    ['number', number, 5],
    ['string', text, 't'],
    ['array', { type: 'array', items: number }, [4]],
  ])('is that of the declaration that applies, not of one written before it: %s', (kind, type, given) => {
    const pieces = [
      when('/a === 1', open({ ...closed(type), ...(kind === 'array' ? { items: number } : { properties: {} }) })),
      when('/b === 1', open({ oneOf: [closed(type)] })),
    ];
    for (const allOf of [pieces, [...pieces].reverse()]) {
      const field = openField({ properties: { a: number, b: number, c: number }, allOf }, { b: 1, c: 1, p: given });
      expect([field.type, field.value]).toEqual([kind, given]);
    }
  });

  it.each<[string, Json, unknown]>([
    ['fields', { properties: { t: { const: 'v' } } }, { t: 'v' }],
    ['rows', { items: number }, [2]],
    ['a closed number', closed(number), 2],
  ])('is found where a schema with %s is a part of the field and stands in its open branch as well', (_, shared, given) => {
    const reference = { $ref: '#/$defs/B' };
    for (const allOf of [[{ anyOf: [reference] }, reference], [reference, { anyOf: [reference] }]]) {
      const field = openField({ $defs: { B: shared }, properties: { c: number, p: { allOf } } }, { p: given });
      expect(field.value).toEqual(given);
    }
  });

  it.each<[string, Json]>([
    ['alone', { oneOf: [closed(number)] }],
    ['beside an open one', { oneOf: [text, closed(number)] }],
    ['in each of two keywords', { oneOf: [closed(number)], anyOf: [{ allOf: [when('/d === 1', text)] }] }],
  ])('is that of its structure until the type of a branch applies that has one only under a condition, %s', (_, branches) => {
    const root = openField({ properties: { c: number, p: { ...branches, properties: { x: number } } } }, { p: { x: 2 } }).rootNode!;
    const read = () => [root.find('/p')!.type, root.find('/p/x')?.value, (root.value as Json).p];
    expect(read()).toEqual(['object', 2, { x: 2 }]);
    root.find('/c')!.setValue(1 as never);
    expect(read()).toEqual(['number', undefined, undefined]);
    root.find('/c')!.setValue(0 as never);
    expect(read()).toEqual(['object', 2, { x: 2 }]);
  });

  const fields = { properties: { x: number } };
  const branch = { oneOf: [closed(number)] };
  const state = (...pieces: readonly Json[]) => pieces.map((p) => ({ properties: { p } }));
  it.each<[string, readonly Json[]]>([
    ['before it', state(branch, fields)],
    ['behind it', state(fields, branch)],
    ['before it with another between', state(branch, { title: 'P' }, fields)],
    ['before a piece with fields', state(branch, { allOf: [fields] })],
    ['before one under a condition', [...state(branch), when('./d === 1', state(fields)[0])]],
    ['in the declaration of a piece under a condition', state({ ...branch, allOf: [when('/d === 1', fields)] })],
  ])('is that of the structure which another declaration writes until that type applies, where such a branch stands %s', (_, allOf) => {
    const form = { properties: { c: number, d: number }, allOf };
    const root = openField(form, { d: 1, p: { x: 2 } }).rootNode!;
    const read = () => [root.find('/p')!.type, root.find('/p/x')?.value];
    expect(read()).toEqual(['object', 2]);
    root.find('/c')!.setValue(1 as never);
    expect(read()).toEqual(['number', undefined]);
    root.find('/c')!.setValue(0 as never);
    expect(read()).toEqual(['object', 2]);
  });

  it('is found without asking another declaration for the type of its branch', () => {
    const literals = { enum: [1, 2] };
    const allOf = [when('/a === 1', state({ oneOf: [literals] })[0]), ...state({ oneOf: [{ anyOf: [when('/b === 1', literals)] }] })];
    expect(openField({ properties: { a: number, b: number }, allOf }, { a: 1, b: 1, p: 2 }).value).toBe(2);
  });

  it('is that of the types stated without a condition, which those under one do not narrow', () => {
    const p = { anyOf: [number], oneOf: [closed(text)], properties: { x: number } };
    const field = openField({ properties: { c: number, p } }, { p: 5 });
    expect([field.type, field.value]).toEqual(['number', 5]);
  });

  it('takes the types that two keywords state under conditions together', () => {
    const p = { oneOf: [closed(number)], anyOf: [{ allOf: [when('/d === 1', text)] }] };
    for (const given of [5, 't'])
      expect(openField({ properties: { c: number, d: number, p } }, { p: given }).value).toBe(given);
  });
});
