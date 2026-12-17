import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../../processes/compile';
import { compileSchema } from '../compileSchema';
import { readConstruction } from './fixtures/readConstruction';

/** Construction refusals shared by the engine and the reference. */
const cases = [
  [
    'dynamic-different-fold-ungated',
    {
      type: 'object',
      oneOf: [
        { properties: { x: { type: 'string' } } },
        { properties: { x: { type: 'number' } } },
      ],
    },
    {
      status: 'refuses',
      code: FormErrorCode.SharedNodeKindConflict,
      schemaPath: '#/oneOf/1/properties/x',
    },
  ],
  [
    'fixed-incompatible-ungated-alternative',
    {
      type: 'object',
      properties: { x: { type: 'string' } },
      oneOf: [{ properties: { x: { type: 'number' } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.SharedNodeKindConflict,
      schemaPath: '#/oneOf/0/properties/x',
    },
  ],
  [
    'fixed-explicit-conflict',
    {
      type: 'object',
      properties: { mode: { type: 'string' }, x: { type: 'string' } },
      allOf: [{ properties: { x: { type: 'number' } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.AllOfTypeRedefinition,
      schemaPath: '#/allOf/0/properties/x',
    },
  ],
  [
    'fixed-const-conflict',
    {
      type: 'object',
      properties: {
        mode: { type: 'string' },
        x: { type: 'object', const: { a: 1 } },
      },
      allOf: [{ properties: { x: { const: { a: 2 } } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.ConflictingConstValues,
      schemaPath: '#/allOf/0/properties/x',
    },
  ],
  [
    'selected-constraints-const-conflict',
    {
      type: 'object',
      properties: {
        mode: { type: 'string' },
        x: { type: 'object', const: { a: 1 }, enum: [{ a: 1 }] },
      },
      allOf: [{ properties: { x: { type: 'object', const: { a: 2 } } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.ConflictingConstValues,
      schemaPath: '#/allOf/0/properties/x',
    },
  ],
  [
    'inferred-allOf-type-conflict',
    {
      type: 'object',
      properties: {
        x: { oneOf: [{ type: 'number', allOf: [{ type: 'string' }] }] },
      },
    },
    {
      status: 'refuses',
      code: FormErrorCode.AllOfTypeRedefinition,
      schemaPath: '#/properties/x/oneOf/0/allOf/0',
    },
  ],
] as const;

it.each(cases)('%s', (name, schema, expectedEngine) => {
  const engine = readConstruction(() => blueprint(schema));
  expect.soft(engine, name).toStrictEqual(expectedEngine);
  expect
    .soft(
      readConstruction(() => compileSchema(schema)),
      name,
    )
    .toStrictEqual(engine);
});
