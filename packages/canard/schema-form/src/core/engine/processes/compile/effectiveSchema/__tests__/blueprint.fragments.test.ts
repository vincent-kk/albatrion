import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import { FormErrorCode } from '../../../../../../errors';
import { blueprint } from '../../blueprint';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';

// filid:contract fragment-declarations
describe('blueprint fragment ownership and strategies', () => {
  it('orders contributors by keyword rank despite authored key order', () => {
    const node = blueprint({
      type: 'object',
      anyOf: [{ properties: { a: { type: 'string' } } }],
      oneOf: [{ properties: { a: { type: 'string' } } }],
      if: {},
      then: { properties: { a: { type: 'string' } } },
      allOf: [{ properties: { a: { type: 'string' } } }],
      properties: { a: { type: 'string' } },
    }).root.childEntries[0].node;
    expect(
      node.declarations.map((declaration) => declaration.schemaPath),
    ).toEqual([
      '#/properties/a',
      '#/allOf/0/properties/a',
      '#/then/properties/a',
      '#/oneOf/0/properties/a',
      '#/anyOf/0/properties/a',
    ]);
  });
  it('keeps sibling reference overlays in different templates', () => {
    const root = blueprint({
      type: 'object',
      $defs: { scalar: { type: 'number' } },
      properties: {
        a: { $ref: '#/$defs/scalar', minimum: 2 },
        b: { $ref: '#/$defs/scalar', maximum: 8 },
      },
    }).root;
    expect(root.childEntries[0].node).not.toBe(root.childEntries[1].node);
    expect(
      root.childEntries[0].node.declarations.some(
        (declaration) =>
          typeof declaration.schema === 'object' &&
          declaration.schema.maximum === 8,
      ),
    ).toBe(false);
    expect(
      root.childEntries[1].node.declarations.some(
        (declaration) =>
          typeof declaration.schema === 'object' &&
          declaration.schema.minimum === 2,
      ),
    ).toBe(false);
  });
  it('shares pure references while retaining edge names and hosts', () => {
    const root = blueprint({
      type: 'object',
      $defs: { scalar: { type: 'number' } },
      properties: {
        a: { $ref: '#/$defs/scalar' },
        b: { $ref: '#/$defs/scalar' },
      },
    }).root;
    expect(root.childEntries[0].node).toBe(root.childEntries[1].node);
    expect(
      root.childEntries.map((edge) => [
        edge.name,
        readRetiredObservation(edge, 'hostPath'),
        edge.declarations[0].path,
      ]),
    ).toEqual([
      ['a', '', '/a'],
      ['b', '', '/b'],
    ]);
    expect(root.childEntries[1].declarations[0].schemaPath).toBe(
      '#/properties/b',
    );
  });
  it('retains inherited overlays in the referring host fragment', () => {
    const result = blueprint({
      type: 'object',
      $defs: { scalar: { type: 'number' } },
      properties: { a: { $ref: '#/$defs/scalar', minimum: 2 } },
    });
    const overlay = result.root.childEntries[0].node.declarations.find(
      (declaration) => readRetiredObservation(declaration, 'isInherited'),
    )!;
    expect(readRetiredObservation(result.fragments[overlay.fragmentId], 'inheritedOverlays')).toContain(
      overlay.id,
    );
    expect(readRetiredObservation(overlay, 'hostPath')).toBe('');
  });
  it('does not consult renderer strategy for fixed primitive rows', () => {
    const isTerminal = vi.fn(() => false);
    expect(
      blueprint({ type: 'string' }, { isTerminal }).root.strategyCapability
        .kind,
    ).toBe('terminal');
    expect(isTerminal).not.toHaveBeenCalled();
  });
  it('lets an explicit false override the renderer decision', () => {
    expect(
      blueprint(
        { type: 'object', options: { terminal: false } },
        { isTerminal: () => true },
      ).root.strategyCapability.kind,
    ).toBe('branch');
  });
  it('switches strategies when a gated declaration votes terminal', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          close: { type: 'boolean' },
          a: { type: 'object', properties: { x: { type: 'number' } } },
        },
        allOf: [
          {
            controls: { active: './close' },
            properties: { a: { type: 'object', options: { terminal: true } } },
          },
        ],
      },
      defaultValue: { close: false, a: { x: 2 } },
    });
    const field = root.find('/a');
    expect(field?.strategy).toBe('branch');
    expect(root.find('/a/x')?.value).toBe(2);
    root.find('/close')!.setValue(true);
    expect(root.find('/a')).toBe(field);
    expect(field?.strategy).toBe('terminal');
    expect(root.find('/a/x')).toBeNull();
    expect(field?.value).toEqual({ x: 2 });
  });
  it('groups virtual fields as references without rewriting required', () => {
    const schema = {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'number' } },
      required: ['pair'],
      options: { virtual: { pair: { fields: ['b', 'a'] } } },
    };
    const root = blueprint(schema).root;
    const pair = root.childEntries.find((edge) => edge.name === 'pair')!.node;
    expect(pair).toMatchObject({
      kind: 'virtual',
      schemaType: undefined,
      strategyCapability: { kind: 'branch' },
      fields: ['b', 'a'],
    });
    expect(pair.childEntries.map((edge) => edge.node)).toEqual([
      root.childEntries[1].node,
      root.childEntries[0].node,
    ]);
    expect(schema.required).toEqual(['pair']);
  });
  it('rejects reordered virtual fields even in exclusive gates', () => {
    expect(() =>
      blueprint({
        type: 'object',
        properties: { a: { type: 'string' }, b: { type: 'string' } },
        if: {},
        then: { options: { virtual: { pair: { fields: ['a', 'b'] } } } },
        else: { options: { virtual: { pair: { fields: ['b', 'a'] } } } },
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.VirtualFieldsMismatch,
      }),
    );
  });
  it('rejects a virtual terminal strategy and missing real fields', () => {
    expect(() =>
      blueprint({
        type: 'object',
        properties: { a: { type: 'string' } },
        options: {
          virtual: { pair: { fields: ['a'], options: { terminal: true } } },
        },
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.TerminalOptionUnsupported,
      }),
    );
    expect(() =>
      blueprint({
        type: 'object',
        options: { virtual: { pair: { fields: ['missing'] } } },
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.VirtualFieldsNotInProperties,
      }),
    );
  });
  it('rejects a virtual group named like a real property of its object', () => {
    expect(() =>
      blueprint({
        type: 'object',
        properties: {
          holder: {
            type: 'object',
            properties: {
              x: { type: 'string' },
              a: { type: 'number' },
              b: { type: 'string' },
            },
            options: { virtual: { x: { fields: ['a', 'b'] } } },
          },
        },
      }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.VirtualNameConflict,
        message: expect.stringMatching(/"x".*\/holder/),
        details: expect.objectContaining({
          schemaPath: '#/properties/holder/options/virtual/x',
          name: 'x',
          path: '/holder',
        }),
      }),
    );
  });
  it.each([
    [
      'an allOf fragment declares the property',
      {
        properties: { a: { type: 'number' }, b: { type: 'string' } },
        allOf: [{ properties: { x: { type: 'string' } } }],
        options: { virtual: { x: { fields: ['a', 'b'] } } },
      },
    ],
    [
      'an allOf fragment declares the group',
      {
        properties: {
          x: { type: 'string' },
          a: { type: 'number' },
          b: { type: 'string' },
        },
        allOf: [{ options: { virtual: { x: { fields: ['a', 'b'] } } } }],
      },
    ],
    [
      'a conditioned fragment declares the property',
      {
        properties: {
          open: { type: 'boolean' },
          a: { type: 'number' },
          b: { type: 'string' },
        },
        if: { properties: { open: { const: true } } },
        then: { properties: { x: { type: 'string' } } },
        options: { virtual: { x: { fields: ['a', 'b'] } } },
      },
    ],
    [
      'a oneOf alternative declares the property',
      {
        properties: { a: { type: 'number' }, b: { type: 'string' } },
        oneOf: [
          { properties: { x: { type: 'string' } } },
          { properties: { y: { type: 'string' } } },
        ],
        options: { virtual: { x: { fields: ['a', 'b'] } } },
      },
    ],
    [
      'the group is named like one of its own fields',
      {
        properties: { a: { type: 'number' }, b: { type: 'string' } },
        options: { virtual: { a: { fields: ['a', 'b'] } } },
      },
    ],
  ])('rejects the same collision when %s', (_, schema) => {
    expect(() => blueprint({ type: 'object', ...schema })).toThrow(
      expect.objectContaining({ code: FormErrorCode.VirtualNameConflict }),
    );
  });
  it('mounts a group named like a property of another object or by a unique name', () => {
    const root = blueprint({
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'string' },
        nested: { type: 'object', properties: { x: { type: 'string' } } },
        left: {
          type: 'object',
          properties: { a: { type: 'number' }, b: { type: 'string' } },
          options: { virtual: { y: { fields: ['a', 'b'] } } },
        },
        right: { type: 'object', properties: { y: { type: 'string' } } },
      },
      options: { virtual: { x: { fields: ['a', 'b'] } } },
    }).root;
    const group = root.childEntries.find((edge) => edge.name === 'x')!.node;
    expect(group).toMatchObject({ kind: 'virtual', fields: ['a', 'b'] });
    const left = root.childEntries.find((edge) => edge.name === 'left')!.node;
    expect(
      left.childEntries.find((edge) => edge.name === 'y')!.node,
    ).toMatchObject({ kind: 'virtual', fields: ['a', 'b'] });
  });

  it('preserves fragment controls as direct-child rules without merging them onto the host', () => {
    const root = blueprint({
      type: 'object',
      allOf: [
        {
          controls: { default: { fragment: true }, readOnly: true },
          properties: { a: { type: 'string' } },
        },
      ],
    }).root;
    expect(root.declarations[1].scope).toBe('fragment');
    expect(mergeEffectiveSchema(root, []).schema).not.toHaveProperty(
      'controls.default',
    );
    expect(root.childEntries[0].node.declarations[0].scope).toBe('node');
  });

  it('keeps a branch when selected declarations vote both ways', () => {
    const jsonSchema = {
      type: 'object',
      properties: { x: { type: 'number' } },
      options: { terminal: false },
      allOf: [{ options: { terminal: true } }],
    } as const;
    const template = blueprint(jsonSchema).root;
    const root = nodeFromJSONSchema({ jsonSchema, defaultValue: { x: 2 } });
    expect(root.strategy).toBe('branch');
    expect(root.find('/x')?.value).toBe(2);
    expect(
      template.declarations.map(({ strategyVote }) => strategyVote),
    ).toEqual(['branch', 'terminal']);
  });

  it('allows a sole gated declaration to select an inline or explicit terminal strategy', () => {
    for (const schema of [
      { type: 'object' as const, presentation: { FieldInput: () => null } },
      { type: 'object' as const, options: { terminal: true } },
    ]) {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { on: { type: 'boolean' } },
          allOf: [
            { controls: { active: './on' }, properties: { only: schema } },
          ],
        },
        defaultValue: { on: true },
        isTerminal: isRenderTerminal,
      });
      expect(root.find('/only')?.strategy).toBe('terminal');
      expect(root.find('/only')?.children).toBeNull();
    }
  });

  it('requires a branch vote to veto a selected inline input', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: { type: 'object', options: { terminal: false } },
          b: { type: 'object' },
        },
        allOf: [
          {
            properties: {
              a: { type: 'object', presentation: { FieldInput: () => null } },
              b: { type: 'object', presentation: { FieldInput: () => null } },
            },
          },
        ],
      },
      isTerminal: isRenderTerminal,
    });
    expect(root.find('/a')?.strategy).toBe('branch');
    expect(root.find('/b')?.strategy).toBe('terminal');
  });

  it('lets a title-only overlay abstain from the strategy vote', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        presentation: { FieldInput: () => null },
        allOf: [{ title: 'later' }],
      },
      isTerminal: isRenderTerminal,
    });
    expect(root.strategy).toBe('terminal');
  });
  it('gathers names declared only in active, oneOf, anyOf, discriminator and then/else branches as host children', () => {
    const names = (schema: Record<string, unknown>) =>
      blueprint(schema).root.childEntries.map((edge) => edge.name);
    expect(
      names({
        type: 'object',
        properties: { base: { type: 'string' } },
        if: { properties: { probe: { const: 1 } } },
        then: { properties: { fromThen: { type: 'string' } } },
        else: { properties: { fromElse: { type: 'string' } } },
        oneOf: [
          {
            controls: { active: './base' },
            properties: { fromActive: { type: 'string' } },
          },
          { properties: { fromOneOf: { type: 'string' } } },
        ],
        anyOf: [{ properties: { fromAnyOf: { type: 'string' } } }],
      }),
    ).toEqual(
      expect.arrayContaining([
        'base',
        'fromThen',
        'fromElse',
        'fromActive',
        'fromOneOf',
        'fromAnyOf',
      ]),
    );
    expect(
      names({
        type: 'object',
        controls: { discriminator: 'kind' },
        oneOf: [
          {
            properties: {
              kind: { type: 'string', const: 'a' },
              onlyA: { type: 'string' },
            },
          },
        ],
      }),
    ).toEqual(expect.arrayContaining(['kind', 'onlyA']));
  });

  it('does not gather names written only inside an if schema', () => {
    const names = blueprint({
      type: 'object',
      properties: { base: { type: 'string' } },
      if: { properties: { probe: { const: 1 } } },
      then: { properties: { fromThen: { type: 'string' } } },
    }).root.childEntries.map((edge) => edge.name);
    expect(names).not.toContain('probe');
    expect(names).toContain('fromThen');
  });
});
