import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createEffectiveFieldNode } from '../../__tests__/fixtures/createEffectiveFieldNode';
import type { EffectiveSchemaMemo } from '../types/options';
import type { BlueprintGate } from '../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';

/** A stored condition descriptor; these tests select IDs without evaluating it. */
const gate: BlueprintGate = {
  kind: 'active',
  condition: './enabled',
  hostEdges: [],
  schemaPath: '#/oneOf/0/controls/active',
};

// filid:contract effective-schema
describe('mergeEffectiveSchema', () => {
  it('selects gates and sorts contributions, ignoring shared declaration-only branches', () => {
    const node = createEffectiveFieldNode(
      [
        { title: 'later' },
        { title: 'earlier' },
        { title: 'gated' },
        { title: 'branch' },
      ],
      {},
      [
        { order: [2] },
        { order: [1] },
        { gates: [gate], order: [3] },
        { context: 'declaration', order: [4] },
      ],
    );
    expect(mergeEffectiveSchema(node, []).schema).toMatchObject({
      title: 'later',
    });
    expect(mergeEffectiveSchema(node, [2]).schema).toMatchObject({
      title: 'gated',
    });
    const sole = createEffectiveFieldNode(
      [
        { title: 'branch' },
        { description: 'overlay' },
        { title: 'branch conditional' },
      ],
      {},
      [
        { context: 'declaration' },
        { role: 'overlay' },
        {
          role: 'overlay',
          context: 'declaration',
          scope: 'fragment',
          fragmentId: 0,
        },
      ],
    );
    expect(mergeEffectiveSchema(sole, []).schema).toMatchObject({
      title: 'branch',
      description: 'overlay',
    });
    const host = createEffectiveFieldNode(
      [{ title: 'host' }, { type: 'string' }, { type: 'number' }],
      { kind: 'union', schemaType: ['string', 'number'] },
      [
        {},
        { role: 'overlay', context: 'declaration', scope: 'fragment' },
        { role: 'overlay', context: 'declaration', scope: 'fragment' },
      ],
    );
    expect(
      mergeEffectiveSchema(host, [], { mode: 'static' }).schema,
    ).toMatchObject({
      title: 'host',
      type: ['string', 'number'],
    });
    const validationOnly = createEffectiveFieldNode(
      [{ title: 'host' }, { title: 'validator only', type: 'number' }],
      {},
      [{}, { role: 'overlay', isValidationOnly: true }],
    );
    expect(
      mergeEffectiveSchema(validationOnly, [], { mode: 'static' }).schema,
    ).toMatchObject({ title: 'host', type: 'string' });
  });

  it('intersects numeric, length, item and property bounds with multipleOf', () => {
    const node = createEffectiveFieldNode([
      {
        minimum: 1,
        maximum: 20,
        minLength: 1,
        maxLength: 20,
        minItems: 1,
        maxItems: 20,
        minProperties: 1,
        maxProperties: 20,
        multipleOf: 2,
      },
      {
        minimum: 4,
        maximum: 12,
        minLength: 3,
        maxLength: 10,
        minItems: 2,
        maxItems: 8,
        minProperties: 3,
        maxProperties: 9,
        multipleOf: 3,
      },
    ]);
    expect(mergeEffectiveSchema(node, []).schema).toMatchObject({
      minimum: 4,
      maximum: 12,
      minLength: 3,
      maxLength: 10,
      minItems: 2,
      maxItems: 8,
      minProperties: 3,
      maxProperties: 9,
      multipleOf: 6,
    });
  });

  it('unions required, overwrites annotations, and combines standard readOnly locally', () => {
    const node = createEffectiveFieldNode([
      { required: ['a'], title: 'first', readOnly: true },
      { required: ['a', 'b'], title: 'last', default: 3, readOnly: false },
    ]);
    expect(mergeEffectiveSchema(node, []).schema).toMatchObject({
      required: ['a', 'b'],
      title: 'last',
      default: 3,
      readOnly: true,
    });
  });

  it('intersects enum and const by deep equality without conflating keywords', () => {
    const value = { x: 1 };
    const node = createEffectiveFieldNode([
      { enum: [value, { x: 2 }], const: value },
      { enum: [{ x: 1 }], const: { x: 1 } },
    ]);
    const result = mergeEffectiveSchema(node, []).schema as Record<
      string,
      unknown
    >;
    expect(result.enum).toEqual([value]);
    expect(result.const).toBe(value);
    expect(
      mergeEffectiveSchema(
        createEffectiveFieldNode([{ const: 1 }, { enum: [2] }]),
        [],
        { mode: 'static' },
      ).schema,
    ).toMatchObject({ const: 1, enum: [2] });
  });

  it('reports static enum, const and range failures at the contributing schema path', () => {
    const cases: readonly [BlueprintSchema, BlueprintSchema, string][] = [
      [{ enum: [1] }, { enum: [2] }, FormErrorCode.EmptyEnumIntersection],
      [{ const: 1 }, { const: 2 }, FormErrorCode.ConflictingConstValues],
      [{ minimum: 5 }, { maximum: 2 }, FormErrorCode.InvalidRange],
    ];
    for (const [left, right, code] of cases) {
      const diagnostics: unknown[] = [];
      expect(
        () =>
          mergeEffectiveSchema(createEffectiveFieldNode([left, right]), [], {
            mode: 'static',
            collect: (diagnostic) => diagnostics.push(diagnostic),
          }).schema,
      ).toThrow(expect.objectContaining({ code }));
      expect(diagnostics).toContainEqual(
        expect.objectContaining({ code, schemaPath: '#/allOf/1' }),
      );
    }
  });

  it('keeps runtime impossibility as enum empty or inverted ranges, with const removed', () => {
    expect(
      mergeEffectiveSchema(
        createEffectiveFieldNode([{ enum: [1] }, { enum: [2] }]),
        [],
      ).schema,
    ).toMatchObject({ enum: [] });
    const result = mergeEffectiveSchema(
      createEffectiveFieldNode([{ const: 1 }, { const: 2 }, { const: 3 }]),
      [],
    ).schema as Record<string, unknown>;
    expect(result.enum).toEqual([]);
    expect(result).not.toHaveProperty('const');
    expect(
      mergeEffectiveSchema(
        createEffectiveFieldNode([{ minimum: 5 }, { maximum: 2 }]),
        [],
      ).schema,
    ).toMatchObject({ minimum: 5, maximum: 2 });
  });

  it('preserves the first pattern and appends other distinct patterns as allOf', () => {
    const node = createEffectiveFieldNode([
      { pattern: '^a', allOf: [{ format: 'opaque' }] },
      { pattern: 'z$' },
      { pattern: '^a' },
    ]);
    expect(mergeEffectiveSchema(node, []).schema).toMatchObject({
      pattern: '^a',
      allOf: [{ format: 'opaque' }, { pattern: 'z$' }],
    });
  });

  it('replaces option keys without mutation and preserves borrowed references', () => {
    const shared = { deep: true },
      nested = { second: 2 },
      list = [2];
    const options = { nested: { first: 1 }, shared, list: [1] };
    const node = createEffectiveFieldNode([
      { options },
      { options: { nested, shared: undefined, list } },
    ]);
    const result = mergeEffectiveSchema(node, []).schema as Record<string, any>;
    expect(result.options).toStrictEqual({ nested, shared: undefined, list });
    expect(result.options.nested).toBe(nested);
    expect(result.options.list).toBe(list);
    expect(options).toEqual({ nested: { first: 1 }, shared, list: [1] });
    expect(
      (
        mergeEffectiveSchema(createEffectiveFieldNode([{ options }]), [])
          .schema as Record<string, unknown>
      ).options,
    ).toBe(options);
  });

  it('leaves behavioral, state and virtual declarations intact outside effective hints', () => {
    const derived = () => 1;
    const controls = {
      derived,
      active: './enabled',
      watch: ['./a'],
      default: 1,
    };
    const virtual = [{ name: 'group', fields: ['a'] }];
    const node = createEffectiveFieldNode([
      { controls, options: { virtual, omitEmpty: true } },
      { controls: { watch: ['./b'], default: 2 } },
    ]);
    expect(mergeEffectiveSchema(node, []).schema).toMatchObject({
      controls: { watch: ['./b'], default: 2 },
      options: { omitEmpty: true },
    });
    expect(
      (mergeEffectiveSchema(node, []).schema as Record<string, any>).controls,
    ).not.toHaveProperty('derived');
    expect(node.declarations[0].schema).toEqual({
      controls,
      options: { virtual, omitEmpty: true },
    });
    expect(
      (mergeEffectiveSchema(node, []).schema as Record<string, any>).options,
    ).not.toHaveProperty('virtual');
    const fragment = createEffectiveFieldNode(
      [
        { controls: { watch: ['./node'], default: 1 } },
        { controls: { default: 2 } },
      ],
      {},
      [{}, { role: 'overlay', scope: 'fragment' }],
    );
    // DECISIONS.md: a fragment's default belongs to its host. A fragment that states watch is refused before the merge.
    expect(mergeEffectiveSchema(fragment, []).schema).toMatchObject({
      controls: { watch: ['./node'], default: 2 },
    });
  });

  it('narrows integer subsets and preserves scalar or shared static type identity', () => {
    const schemaType = Object.freeze(['string', 'number'] as const);
    const node = createEffectiveFieldNode(
      [{ type: schemaType }, { type: 'integer' }],
      { kind: 'union', schemaType },
      [{}, { gates: [gate] }],
    );
    expect(
      (mergeEffectiveSchema(node, []).schema as Record<string, unknown>).type,
    ).toBe(schemaType);
    expect(mergeEffectiveSchema(node, [1]).schema).toMatchObject({
      type: ['integer'],
    });
    const scalar = createEffectiveFieldNode(
      [{ type: 'number' }, { type: 'number' }],
      { kind: 'number', schemaType: 'number' },
      [{}, { gates: [gate] }],
    );
    expect(mergeEffectiveSchema(scalar, [1]).schema).toMatchObject({
      type: 'number',
    });
    const nullable = createEffectiveFieldNode(
      [{ type: ['number', 'null'] }, { type: 'number' }],
      { kind: 'number', schemaType: 'number', isNullable: true },
    );
    expect(mergeEffectiveSchema(nullable, []).schema).toMatchObject({
      type: 'number',
      nullable: false,
    });
    const nullOnly = createEffectiveFieldNode(
      [{ type: ['number', 'null'] }, { type: 'null' }],
      { kind: 'number', schemaType: 'number', isNullable: true },
    );
    expect(mergeEffectiveSchema(nullOnly, []).schema).toMatchObject({
      type: 'null',
      nullable: true,
    });
  });

  it('represents runtime gated type conflict without throwing or creating type empty', () => {
    const node = createEffectiveFieldNode(
      [{ type: 'string' }, { type: 'number' }],
      {},
      [{}, { gates: [gate] }],
    );
    const conflicted = mergeEffectiveSchema(node, [1]);
    expect(conflicted.hasTypeConflict).toBe(true);
    expect(conflicted.schema).toMatchObject({ type: 'string' });
    expect(conflicted.schema).not.toHaveProperty('enum');
    expect(node.declarations[1].schema).toEqual({ type: 'number' });
    expect(
      () => mergeEffectiveSchema(node, [1], { mode: 'static' }).schema,
    ).toThrow('ALL_OF_TYPE_REDEFINITION');
  });

  it('memoizes normalized active sets and separates static from runtime checks', () => {
    const node = createEffectiveFieldNode([{ const: 1 }, { const: 2 }], {}, [
      {},
      { gates: [gate] },
    ]);
    const first = mergeEffectiveSchema(node, [1]).schema;
    expect(mergeEffectiveSchema(node, [1, 1, 0]).schema).toBe(first);
    expect(mergeEffectiveSchema(node, []).schema).not.toBe(first);
    expect(
      () => mergeEffectiveSchema(node, [1], { mode: 'static' }).schema,
    ).toThrow('CONFLICTING_CONST_VALUES');
  });

  it('separates memo contexts by atomic predicate and accepts a caller-owned memo', () => {
    const earlier = { opaque: true, a: 1 },
      later = { opaque: true, b: 2 };
    const node = createEffectiveFieldNode([
      { presentation: { input: earlier } },
      { presentation: { input: later } },
    ]);
    const isAtomic = (value: unknown) =>
      typeof value === 'object' && value !== null && 'opaque' in value;
    const memo: EffectiveSchemaMemo = new WeakMap();
    const atomic = mergeEffectiveSchema(node, [], { isAtomic }, memo)
      .schema as Record<string, any>;
    expect(atomic.presentation.input).toBe(later);
    expect(mergeEffectiveSchema(node, [], { isAtomic }, memo).schema).toBe(
      atomic,
    );
    const ordinary = mergeEffectiveSchema(node, [], {}, memo).schema;
    expect(ordinary).not.toBe(atomic);
    expect(ordinary).toHaveProperty('presentation.input', later);
  });

  it('keeps boolean false schemas and ignores boolean true overlays', () => {
    expect(
      mergeEffectiveSchema(createEffectiveFieldNode([false]), []).schema,
    ).toBe(false);
    expect(
      mergeEffectiveSchema(
        createEffectiveFieldNode([true, { title: 'hint' }]),
        [],
      ).schema,
    ).toMatchObject({ title: 'hint' });
  });

  it('preserves draft-04 boolean exclusivity with its authored bound in allOf', () => {
    const relaxed = mergeEffectiveSchema(
      createEffectiveFieldNode([
        { minimum: 1, exclusiveMinimum: true },
        { minimum: 2, exclusiveMinimum: false },
      ]),
      [],
    ).schema as Record<string, unknown>;
    expect(relaxed).toMatchObject({
      minimum: 2,
      allOf: [
        { minimum: 1, exclusiveMinimum: true },
        { minimum: 2, exclusiveMinimum: false },
      ],
    });
    expect(relaxed).not.toHaveProperty('exclusiveMinimum');
    const strict = mergeEffectiveSchema(
      createEffectiveFieldNode([
        { minimum: 2, exclusiveMinimum: true },
        { minimum: 2, exclusiveMinimum: false },
      ]),
      [],
    ).schema as Record<string, unknown>;
    expect(strict).toMatchObject({
      minimum: 2,
      allOf: [
        { minimum: 2, exclusiveMinimum: true },
        { minimum: 2, exclusiveMinimum: false },
      ],
    });
    expect(strict).not.toHaveProperty('exclusiveMinimum');
  });
  describe('empty-set judgement needs two contributions', () => {
    const staticMode = { mode: 'static' } as const;

    it('leaves a single contribution inverted range and literal empty enum to the validator', () => {
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ minimum: 5, maximum: 3 }]),
          [],
          staticMode,
        ),
      ).not.toThrow();
      expect(
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ minimum: 5, maximum: 3 }]),
          [],
          staticMode,
        ).schema,
      ).toMatchObject({ minimum: 5, maximum: 3 });
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ enum: [] }]),
          [],
          staticMode,
        ),
      ).not.toThrow();
      expect(
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ enum: [] }]),
          [],
          staticMode,
        ).schema,
      ).toMatchObject({ enum: [] });
    });

    it('throws only when the contribution writes the pair after the target already held one', () => {
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([
            { minimum: 5, maximum: 3 },
            { description: 'x' },
          ]),
          [],
          staticMode,
        ),
      ).not.toThrow();
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([
            { minimum: 5, maximum: 3 },
            { minimum: 1 },
          ]),
          [],
          staticMode,
        ),
      ).toThrow('INVALID_RANGE');
    });

    it.each([
      ['minimum', 'maximum'],
      ['exclusiveMinimum', 'exclusiveMaximum'],
      ['minLength', 'maxLength'],
      ['minItems', 'maxItems'],
      ['minProperties', 'maxProperties'],
    ] as const)('judges the %s/%s pair on its own', (lower, upper) => {
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ [lower]: 5 }, { [upper]: 2 }]),
          [],
          staticMode,
        ),
      ).toThrow('INVALID_RANGE');
      expect(() =>
        mergeEffectiveSchema(
          createEffectiveFieldNode([{ [lower]: 5, [upper]: 2 }]),
          [],
          staticMode,
        ),
      ).not.toThrow();
    });

    it('does not compare inclusive with exclusive bounds or read minContains/maxContains', () => {
      for (const pair of [
        [{ minimum: 5 }, { exclusiveMaximum: 2 }],
        [{ minContains: 5 }, { maxContains: 2 }],
      ])
        expect(() =>
          mergeEffectiveSchema(createEffectiveFieldNode(pair), [], staticMode),
        ).not.toThrow();
    });

    it('passes minContains/maxContains through to the merged schema unchanged', () => {
      const schema = mergeEffectiveSchema(
        createEffectiveFieldNode([{ minContains: 5, maxContains: 2 }]),
        [],
        staticMode,
      ).schema;
      expect(schema).toMatchObject({ minContains: 5, maxContains: 2 });
    });

    it('still rejects an empty intersection of two enum contributions', () => {
      for (const pair of [
        [{ enum: [1] }, { enum: [2] }],
        [{ enum: [] }, { enum: ['a'] }],
      ])
        expect(() =>
          mergeEffectiveSchema(createEffectiveFieldNode(pair), [], staticMode),
        ).toThrow('EMPTY_ENUM_INTERSECTION');
    });
  });

  describe('result record', () => {
    it('signals a gated type conflict without writing enum empty', () => {
      const node = createEffectiveFieldNode(
        [{ type: 'string' }, { type: 'number' }],
        {},
        [{}, { gates: [gate] }],
      );
      const conflicted = mergeEffectiveSchema(node, [1]);
      expect(conflicted.hasTypeConflict).toBe(true);
      expect(conflicted.schema).toMatchObject({ type: 'string' });
      expect(conflicted.schema).not.toHaveProperty('enum');
      expect(mergeEffectiveSchema(node, []).hasTypeConflict).toBe(false);
    });

    it('keeps const conflicts as enum empty without a type conflict', () => {
      const node = createEffectiveFieldNode([{ const: 1 }, { const: 2 }], {}, [
        {},
        { gates: [gate] },
      ]);
      const result = mergeEffectiveSchema(node, [1]);
      expect(result.hasTypeConflict).toBe(false);
      expect(result.schema).toMatchObject({ enum: [] });
    });

    it('returns the same frozen record for the same active set, including false schemas', () => {
      const node = createEffectiveFieldNode(
        [{ type: 'string' }, { type: 'number' }],
        {},
        [{}, { gates: [gate] }],
      );
      const first = mergeEffectiveSchema(node, [1]);
      expect(mergeEffectiveSchema(node, [1, 1, 0])).toBe(first);
      expect(Object.isFrozen(first)).toBe(true);
      expect(Object.isFrozen(first.schema)).toBe(true);
      const forbidden = mergeEffectiveSchema(
        createEffectiveFieldNode([false]),
        [],
      );
      expect(forbidden).toEqual({ schema: false, hasTypeConflict: false });
      expect(
        mergeEffectiveSchema(createEffectiveFieldNode([false, {}]), []),
      ).not.toBe(forbidden);
    });
  });
});
