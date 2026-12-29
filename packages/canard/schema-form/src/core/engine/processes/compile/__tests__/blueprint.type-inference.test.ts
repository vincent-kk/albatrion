import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '../../../../../errors';
import { blueprint } from '../compile';

// filid:contract type-inference
describe('blueprint untyped primitive branches', () => {
  it.each([
    [
      'E11',
      { anyOf: [{ type: 'string' }, { type: 'number' }] },
      'union',
      ['string', 'number'],
      false,
    ],
    [
      'E12',
      {
        anyOf: [
          { type: 'integer' },
          { type: 'string', minLength: 1 },
          { type: 'null' },
        ],
      },
      'union',
      ['integer', 'string'],
      true,
    ],
    [
      'E13',
      { anyOf: [{ type: 'string' }, { type: 'null' }] },
      'string',
      'string',
      true,
    ],
    [
      'E17',
      {
        oneOf: [{ type: 'string' }, { type: 'number' }],
        anyOf: [{ type: 'number' }, { type: 'boolean' }],
      },
      'number',
      'number',
      false,
    ],
    [
      'E29',
      { nullable: true, anyOf: [{ type: 'string' }, { type: 'number' }] },
      'union',
      ['string', 'number'],
      false,
    ],
    ['E32', { anyOf: [{ type: 'null' }] }, 'null', 'null', true],
    [
      'E33',
      { oneOf: [{ type: 'null' }], anyOf: [{ type: 'null' }] },
      'null',
      'null',
      true,
    ],
    [
      'E34',
      { anyOf: [{ type: ['string', 'null'] }, { type: 'number' }] },
      'union',
      ['string', 'number'],
      true,
    ],
    [
      'E35',
      { anyOf: [{ type: 'string', nullable: true }, { type: 'number' }] },
      'union',
      ['string', 'number'],
      true,
    ],
    [
      'E16',
      { oneOf: [{ type: 'object' }, { type: 'object' }] },
      'object',
      'object',
      false,
    ],
  ] as const)('%s', (_id, schema, kind, schemaType, nullable) => {
    expect(blueprint(schema).root).toMatchObject({
      kind,
      schemaType,
      isNullable: nullable,
      strategyCapability: { kind: kind === 'object' ? 'branch' : 'terminal' },
    });
  });

  it.each([
    [{ anyOf: [{ type: 'string' }, { type: 'null' }] }],
    [{ anyOf: [{ type: ['string', 'null'] }, { type: 'number' }] }],
    [{ anyOf: [{ type: 'integer' }, { type: 'number' }, { type: 'string', nullable: true }] }],
    [{ oneOf: [{ type: 'string' }, { type: 'number' }], anyOf: [{ type: 'number' }, { type: 'boolean' }] }],
    [{ allOf: [{ anyOf: [{ type: 'string' }] }], anyOf: [{ type: 'number' }] }],
    [{ anyOf: [{ allOf: [{ type: ['string', 'number'] }, { type: 'number' }] }, { $ref: '#/$defs/text' }] }],
    [{ $ref: '#/$defs/either', anyOf: [{ type: 'null' }] }],
    [{ anyOf: [{ type: 'null' }, { type: 'string', controls: { active: '../a === 1' } }] }],
  ])('records for the other declarations of the field the types it has alone: %j', (field) => {
    const { root } = blueprint({
      type: 'object',
      properties: { p: field },
      $defs: { text: { type: 'string' }, either: { anyOf: [{ type: 'string' }, { type: 'number' }] } },
    } as never);
    const { node } = root.childEntries[0];
    expect(node.declarations[0].alternatives).toEqual(node.authoredTypes);
  });

  it.each([
    [{ type: ['string', 'number'], oneOf: [{ type: 'number' }] }],
    [{ allOf: [{ type: 'number' }], anyOf: [{ type: 'number' }] }],
    [{ type: 'string' }],
  ])('records none where the field states a type: %j', (field) => {
    const { root } = blueprint({ type: 'object', properties: { p: field } } as never);
    expect(root.childEntries[0].node.declarations[0].alternatives).toBeUndefined();
  });

  it.each([
    ['E14', { anyOf: [{ const: 'a' }, { type: 'number' }] }],
    ['E15', { anyOf: [{ type: 'object' }, { type: 'string' }] }],
  ] as const)('%s requires explicit type guidance', (_id, schema) => {
    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
      }),
    );
  });
});
