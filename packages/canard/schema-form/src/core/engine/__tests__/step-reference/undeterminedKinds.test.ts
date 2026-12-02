import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { compileSchema } from './compileSchema';
import { step } from './step';
import type { Schema } from './types';

/** Authored shapes compared both at the root and at a property. */
const rootShapes = {
  structural: { properties: { p: { type: 'number' } } },
  gated: { oneOf: [{ type: 'object', controls: { active: './on' } }] },
  mixed: { oneOf: [{ type: 'object' }, { type: 'string' }] },
  literals: { anyOf: [{ enum: [1] }, { enum: [2] }] },
  nestedGated: {
    oneOf: [{ oneOf: [{ type: 'object', controls: { active: './on' } }] }],
  },
} satisfies Record<string, Schema>;

/** Place the compared declaration beside the numeric input used by sibling gates. */
function nestedSchema(field: Schema): Schema {
  return { type: 'object', properties: { m: { type: 'number' }, f: field } };
}

it.each([
  { name: 'an empty field', field: {} },
  { name: 'a default-only field', field: { default: 1 } },
  { name: 'a metadata-only field', field: { title: 'No kind' } },
  { name: 'a true schema', field: true },
  { name: 'a false schema', field: false },
  { name: 'a mixed enum', field: { enum: [1, 'text'] } },
  { name: 'an empty enum', field: { enum: [] } },
  { name: 'a container literal', field: { const: { x: 1 } } },
  { name: 'a malformed enum', field: { enum: 'word' } },
])('refuses $name at its authored address', ({ field }) => {
  const schema: Schema = { type: 'object', properties: { p: field } };
  const failure = expect.objectContaining({
    code: FormErrorCode.UnknownJsonSchema,
    details: expect.objectContaining({ schemaPath: '#/properties/p' }),
  });
  expect(() => blueprint(schema)).toThrow(failure);
  expect(() => compileSchema(schema)).toThrow(failure);
});

it.each([
  {
    name: 'a container keyword only',
    schema: rootShapes.structural,
  },
  {
    name: 'a gated alternative only',
    schema: rootShapes.gated,
  },
])('refuses the root with $name', ({ schema }) => {
  const failure = expect.objectContaining({
    code: FormErrorCode.UnknownJsonSchema,
    details: expect.objectContaining({ schemaPath: '#' }),
  });
  expect(() => blueprint(schema)).toThrow(failure);
  expect(() => compileSchema(schema)).toThrow(failure);
});

it.each([
  { name: 'a nullable primitive enum', field: { enum: [1, 2, null] } },
  {
    name: 'a typed mixed enum',
    field: { type: ['number', 'string'], enum: [1, 'text'] },
  },
  { name: 'a typed empty enum', field: { type: 'number', enum: [] } },
  {
    name: 'a child with structural evidence',
    field: { properties: { x: { type: 'number' } } },
  },
])('accepts $name', ({ field }) => {
  const schema: Schema = { type: 'object', properties: { p: field } };
  expect(() => blueprint(schema)).not.toThrow();
  expect(() => compileSchema(schema)).not.toThrow();
});

it('accepts a typeless overlay when another declaration supplies the kind', () => {
  const schema: Schema = {
    type: 'object',
    properties: { p: { type: 'number' }, on: { type: 'boolean' } },
    allOf: [
      { controls: { active: './on' }, properties: { p: { title: 'Overlay' } } },
    ],
  };
  expect(() => blueprint(schema)).not.toThrow();
  expect(() => compileSchema(schema)).not.toThrow();
});

it.each([
  {
    name: 'an inferred container and primitive union',
    schema: rootShapes.mixed,
    path: '#',
  },
  {
    name: 'an inferred alternative with only a literal',
    schema: rootShapes.literals,
    path: '#/anyOf/0',
  },
  {
    name: 'a nested alternative with only gated branches',
    schema: rootShapes.nestedGated,
    path: '#/oneOf/0',
  },
  ...[{ enum: [1, 'text'] }, { enum: [] }, { const: {} }].map((field) => ({
    name:
      'ambiguous literals beside a typed gated declaration ' +
      JSON.stringify(field),
    schema: {
      type: 'object',
      properties: { p: field, on: { type: 'boolean' } },
      allOf: [
        { controls: { active: './on' }, properties: { p: { type: 'number' } } },
      ],
    },
    path: '#/properties/p',
  })),
])('refuses $name at $path', ({ schema, path }) => {
  const failure = expect.objectContaining({
    code: FormErrorCode.UnknownJsonSchema,
    details: expect.objectContaining({ schemaPath: path }),
  });
  expect(() => blueprint(schema)).toThrow(failure);
  expect(() => compileSchema(schema)).toThrow(failure);
});

it('accepts structural evidence at a nested address as an object', () => {
  const schema = nestedSchema(rootShapes.structural);
  const field = blueprint(schema).root.childEntries.find(
    ({ name }) => name === 'f',
  );
  expect(field?.node.schemaType).toBe('object');
  const reference = step(schema, undefined, {
    kind: 'load',
    value: { m: 1, f: { p: 2 } },
  }).readings.get('/f');
  expect(reference?.isLive).toBe(true);
  expect(reference?.types).toStrictEqual(['object']);
});

it.each([
  {
    name: 'a container mixed with a primitive',
    field: rootShapes.mixed,
    path: '#/properties/f',
  },
  {
    name: 'a literal-only alternative',
    field: rootShapes.literals,
    path: '#/properties/f/anyOf/0',
  },
  {
    name: 'a nested alternative with only gated branches',
    field: rootShapes.nestedGated,
    path: '#/properties/f/oneOf/0',
  },
])('refuses $name at the nested path $path', ({ field, path }) => {
  const schema = nestedSchema(field);
  const failure = expect.objectContaining({
    code: FormErrorCode.UnknownJsonSchema,
    details: expect.objectContaining({ schemaPath: path }),
  });
  expect(() => blueprint(schema)).toThrow(failure);
  expect(() => compileSchema(schema)).toThrow(failure);
});

describe('pending decision A75b: kinds from alternatives', () => {
  // Remove these rows with the unit that settles A75b.
  it.each([
    {
      name: 'the root comparison shape at a property',
      field: rootShapes.gated,
      value: { on: true },
      kind: 'object',
    },
    {
      name: 'a string alternative gated by a sibling',
      field: {
        oneOf: [{ type: 'string', controls: { active: '../m === 1' } }],
      },
      value: 'ready',
      kind: 'string',
    },
  ])('records both readings for $name', ({ field, value, kind }) => {
    const schema = nestedSchema(field);
    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({ schemaPath: '#/properties/f' }),
      }),
    );
    const reference = step(schema, undefined, {
      kind: 'load',
      value: { m: 1, f: value },
    }).readings.get('/f');
    expect(reference?.isLive).toBe(true);
    expect(reference?.types).toStrictEqual([kind]);
  });
});
