import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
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
  ['both, with a branch for one of them', { ...both, oneOf: [number] }, [[4, 4], ['t', 't']]],
])('keeps the alternatives a field states itself a union: %s', (_, p, values) => {
  for (const [given, shown] of values) {
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { p } } as AuthoredSchema,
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
  expect(field.jsonSchema).toMatchObject({ type: 'integer' });
});
