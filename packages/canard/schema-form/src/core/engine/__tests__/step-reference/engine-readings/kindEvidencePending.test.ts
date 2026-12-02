import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../../blueprint';
import { compileSchema } from '../compileSchema';
import { readConstruction } from './fixtures/readConstruction';

/** Engine diagnostics and the reference construction behavior pending alignment. */
const cases = [
  [
    'branch compatibility control: dynamic-different-fold-ungated',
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
    'branch compatibility control: fixed-incompatible-ungated-alternative',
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
    'pending ledger A121: fixed-type-ungated-alternative/mixed-enum',
    {
      type: 'object',
      properties: { x: { type: 'string' } },
      oneOf: [{ properties: { x: { enum: ['a', 1] } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/oneOf/0/properties/x',
    },
  ],
  [
    'pending ledger A121: fixed-type-ungated-alternative/empty-enum',
    {
      type: 'object',
      properties: { x: { type: 'string' } },
      oneOf: [{ properties: { x: { enum: [] } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/oneOf/0/properties/x',
    },
  ],
  [
    'pending ledger A121: fixed-type-ungated-alternative/container-const',
    {
      type: 'object',
      properties: { x: { type: 'object' } },
      oneOf: [{ properties: { x: { const: { a: 2 } } } }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/oneOf/0/properties/x',
    },
  ],
  [
    'pending ledger A118: fixed-explicit-conflict',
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
    'pending ledger A120: fixed-const-conflict',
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
    'pending ledger A120: selected-constraints-const-conflict',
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
    'pending ledger A118: inferred-allOf-type-conflict',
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
    .toStrictEqual({ status: 'constructs' });
});
