import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { compileSchema } from './compileSchema';
import type { Schema } from './types';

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
    schema: { properties: { p: { type: 'number' } } },
  },
  {
    name: 'a gated alternative only',
    schema: { oneOf: [{ type: 'object', controls: { active: './on' } }] },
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
    schema: { oneOf: [{ type: 'object' }, { type: 'string' }] },
    path: '#',
  },
  {
    name: 'an inferred alternative with only a literal',
    schema: { anyOf: [{ enum: [1] }, { enum: [2] }] },
    path: '#/anyOf/0',
  },
  {
    name: 'a nested alternative with only gated branches',
    schema: {
      oneOf: [{ oneOf: [{ type: 'object', controls: { active: './on' } }] }],
    },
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
