import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../../processes/compile';
import { compileSchema } from '../compileSchema';
import { readConstruction } from './fixtures/readConstruction';

/** Authored witnesses for kind inference and its diagnostics. */
const cases = [
  [
    'undetermined-fixed',
    { type: 'object', properties: { x: { title: 'No evidence' } } },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/properties/x',
    },
  ],
  [
    'undetermined-dynamic',
    {
      type: 'object',
      properties: { mode: { type: 'string' } },
      allOf: [
        {
          properties: { x: { title: 'No evidence' } },
          controls: { active: './mode === "on"' },
        },
      ],
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/allOf/0/properties/x',
    },
  ],
  [
    'fixed-declaration-union',
    {
      type: 'object',
      properties: { mode: { type: 'string' }, x: { title: 'Own slot' } },
      allOf: [
        {
          properties: { x: { type: 'string' } },
          controls: { active: './mode === "on"' },
        },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'dynamic-typeless-owner',
    {
      type: 'object',
      properties: { mode: { type: 'string' } },
      allOf: [
        {
          properties: { x: { title: 'Overlay' } },
          controls: { active: './mode === "on"' },
        },
        {
          properties: { x: { type: 'string' } },
          controls: { active: './mode === "on"' },
        },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'dynamic-same-fold',
    {
      type: 'object',
      oneOf: [
        { properties: { x: { type: 'integer' } } },
        { properties: { x: { type: ['number', 'null'] } } },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'dynamic-different-fold-gated',
    {
      type: 'object',
      properties: { mode: { type: 'string' } },
      allOf: [
        {
          properties: { x: { type: 'string' } },
          controls: { active: './mode === "on"' },
        },
        {
          properties: { x: { type: 'number' } },
          controls: { active: './mode === "on"' },
        },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'fixed-compatible-ungated-alternative',
    {
      type: 'object',
      properties: { x: { type: ['string', 'number'] } },
      oneOf: [{ properties: { x: { type: 'string' } } }],
    },
    { status: 'constructs' },
  ],
  [
    'fixed-typeless-ungated-alternative',
    {
      type: 'object',
      properties: { x: { type: 'string' } },
      oneOf: [{ properties: { x: { title: 'Overlay' } } }],
    },
    { status: 'constructs' },
  ],
  [
    'ungated-parent-type-and-mixed-after-typeless-own',
    {
      type: 'object',
      properties: { mode: { type: 'string' }, x: { title: 'Own slot' } },
      allOf: [
        { properties: { x: { type: 'string' } } },
        { properties: { x: { enum: ['a', 1] } } },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'ungated-parent-mixed-and-type-after-typeless-own',
    {
      type: 'object',
      properties: { mode: { type: 'string' }, x: { title: 'Own slot' } },
      allOf: [
        { properties: { x: { enum: ['a', 1] } } },
        { properties: { x: { type: 'string' } } },
      ],
    },
    { status: 'constructs' },
  ],
  [
    'branch-unconstrained',
    { anyOf: [{ const: 'a' }, { type: 'object' }] },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/anyOf/0',
    },
  ],
  [
    'branch-container-union',
    { anyOf: [{ type: 'object' }, { type: 'array' }] },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#',
    },
  ],
  [
    'branch-intersection-empty',
    { oneOf: [{ type: 'number' }], anyOf: [{ type: 'boolean' }] },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#',
    },
  ],
  [
    'branch-intersection-integer',
    { oneOf: [{ type: 'number' }], anyOf: [{ type: 'integer' }] },
    { status: 'constructs' },
  ],
  [
    'branch-cycle-with-exit',
    { anyOf: [{ $ref: '#' }, { type: 'object' }] },
    {
      status: 'refuses',
      code: FormErrorCode.CircularFragment,
      schemaPath: '#/anyOf/0',
    },
  ],
  [
    'branch-cyclic-target-with-exit',
    {
      $defs: { loop: { type: 'array', $ref: '#/$defs/loop' } },
      anyOf: [{ $ref: '#/$defs/loop' }, { type: 'object' }],
    },
    {
      status: 'refuses',
      code: FormErrorCode.CircularFragment,
      schemaPath: '#/$defs/loop',
    },
  ],
  [
    'branch-only-cycle',
    { anyOf: [{ $ref: '#' }] },
    {
      status: 'refuses',
      code: FormErrorCode.CircularFragment,
      schemaPath: '#/anyOf/0',
    },
  ],
  ['literal-null', { const: null }, { status: 'constructs' }],
  ['literal-primitive-and-null', { enum: [1, null] }, { status: 'constructs' }],
  [
    'literal-malformed-enum',
    { enum: 'a' },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#',
    },
  ],
  [
    'invalid-explicit-type',
    { type: [] },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#',
    },
  ],
  [
    'root-structure',
    { properties: { a: { type: 'string' } } },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#',
    },
  ],
  [
    'structure-items',
    { type: 'object', properties: { x: { items: { type: 'string' } } } },
    { status: 'constructs' },
  ],
  [
    'structure-prefixItems',
    {
      type: 'object',
      properties: { x: { prefixItems: [{ type: 'string' }] } },
    },
    { status: 'constructs' },
  ],
  [
    'field-active',
    {
      type: 'object',
      properties: {
        x: {
          oneOf: [{ type: 'object', controls: { active: '../mode === "on"' } }],
        },
        mode: { type: 'string' },
      },
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/properties/x',
    },
  ],
  [
    'field-discriminator',
    {
      type: 'object',
      properties: {
        x: {
          controls: { discriminator: 'tag' },
          oneOf: [
            {
              type: 'object',
              properties: { tag: { type: 'string', const: 'a' } },
            },
            {
              type: 'object',
              properties: { tag: { type: 'string', const: 'b' } },
            },
          ],
        },
      },
    },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/properties/x',
    },
  ],
  [
    'branch-address-already-visited',
    {
      $ref: '#/anyOf/0',
      anyOf: [{ anyOf: [{ type: 'object' }] }, { type: 'object' }],
    },
    { status: 'constructs' },
  ],
  [
    'branch-object-with-null',
    { anyOf: [{ type: 'object' }, { type: 'null' }] },
    { status: 'constructs' },
  ],
  [
    'boolean-branch-unconstrained',
    { anyOf: [true, { type: 'object' }] },
    {
      status: 'refuses',
      code: FormErrorCode.UnknownJsonSchema,
      schemaPath: '#/anyOf/0',
    },
  ],
  [
    'explicit-nullable',
    { type: 'string', nullable: true },
    { status: 'constructs' },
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
