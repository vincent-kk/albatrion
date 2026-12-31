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

  it('records the open alternatives of a shape and of the pieces that a condition chooses in it', () => {
    const active = { active: '../a === 1' };
    const { root } = blueprint({
      type: 'object',
      properties: {
        p: {
          type: ['string', 'number', 'null'],
          $ref: '#/$defs/either',
          anyOf: [
            { type: 'null' },
            { allOf: [{ type: ['string', 'number'] }, { type: 'number' }, { type: 'number', controls: active }] },
          ],
          oneOf: [{ type: 'string', controls: active, oneOf: [{ type: 'string' }] }, { type: 'null' }],
        },
      },
      $defs: { either: { anyOf: [{ type: 'string' }, { type: 'number' }], oneOf: [{ type: 'string' }, { title: 'any' }] } },
    } as never);
    const { declarations } = root.childEntries[0].node;
    const [shape] = declarations;
    const leaf = (types: string[], pieces: unknown[] = []) => ({ types, groups: [], pieces });
    // The keyword of the reference stands on its own, its `oneOf` takes any value, and the `oneOf` of the field is a choice.
    const at = (path: string) => declarations.find(({ schemaPath }) => schemaPath === path)!;
    const { gates } = at('#/properties/p/anyOf/1/allOf/2');
    const narrowed = leaf(['number'], [{ gates, place: leaf(['number']) }]);
    expect(shape.alternatives).toEqual([[leaf(['null']), narrowed], [leaf(['string']), leaf(['number'])]]);
    expect(at('#/properties/p/anyOf/1/allOf/2').within).toEqual([shape.alternatives![0][1]]);
    expect(at('#/properties/p/anyOf/1').opens).toBe(shape.alternatives![0][1]);
    const chosen = at('#/properties/p/oneOf/0');
    expect(chosen.within).toBeUndefined();
    expect(chosen.alternatives).toEqual([[leaf(['string'])]]);
  });

  it('E14 opens literals of one kind beside a type of another', () => {
    const { root } = blueprint({ anyOf: [{ const: 'a' }, { type: 'number' }] });
    expect(root.schemaType).toEqual(['string', 'number']);
  });

  it('E15 requires explicit type guidance', () => {
    expect(() => blueprint({ anyOf: [{ type: 'object' }, { type: 'string' }] })).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
      }),
    );
  });
});
