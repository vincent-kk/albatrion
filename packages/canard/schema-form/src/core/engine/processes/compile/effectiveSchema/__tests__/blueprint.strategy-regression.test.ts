import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import { FormErrorCode } from '../../../../../../errors';
import { blueprint } from '../../blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';
import { selectEffectiveDeclarations } from '../utils/merge/selectEffectiveDeclarations';

describe('declaration-only strategy regression', () => {
  it('does not apply branch overlay terminal hints to a static host', () => {
    const schema = {
      type: 'object',
      oneOf: [{ options: { terminal: true } }],
    } as const;
    const node = blueprint(schema).root;
    expect(nodeFromJSONSchema({ jsonSchema: schema }).strategy).toBe('branch');
    expect(mergeEffectiveSchema(node, []).schema).not.toHaveProperty(
      'options.terminal',
    );
  });

  it('binds the editor vote to the sole selected property facet', () => {
    const schema = {
      type: 'object',
      oneOf: [
        {
          properties: {
            p: {
              type: 'object',
              properties: { x: { type: 'number' } },
              presentation: { FieldInput: () => null },
            },
          },
        },
        { properties: { other: { type: 'string' } } },
      ],
    } as const;
    const { root } = blueprint(schema, { isTerminal: isRenderTerminal });
    const mounted = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: { p: { x: 2 } },
      isTerminal: isRenderTerminal,
    });
    expect(mounted.find('/p')?.strategy).toBe('terminal');
    expect(mounted.find('/p/x')).toBeNull();
    const edge = root.childEntries.find(({ name }) => name === 'p')!;
    expect(edge.declarations.map(({ strategyVote }) => strategyVote)).toEqual([
      'terminal',
    ]);
    expect(
      selectEffectiveDeclarations(edge.node, []).map(
        ({ strategyVote }) => strategyVote,
      ),
    ).toEqual(['terminal']);
  });

  it('does not apply a nested conditional overlay in a declaration-only branch', () => {
    const node = blueprint({
      type: 'object',
      oneOf: [
        {
          properties: {
            a: {
              type: 'object',
              if: {},
              then: { options: { terminal: true } },
            },
          },
        },
      ],
    }).root.childEntries[0].node;
    expect(node.strategyCapability.kind).toBe('branch');
    expect(
      mergeEffectiveSchema(
        node,
        node.declarations.map((declaration) => declaration.id),
      ).schema,
    ).not.toHaveProperty('options.terminal');
  });

  it('compiles a routed union that can select a terminal scalar row', () => {
    const { root } = blueprint({
      type: 'object',
      properties: { choose: { type: 'boolean' }, p: {} },
      allOf: [
        {
          controls: { active: './choose' },
          properties: {
            p: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
        {
          controls: { active: '!./choose' },
          properties: { p: { type: 'string' } },
        },
      ],
    });
    const field = root.childEntries.find(({ name }) => name === 'p')?.node;
    expect(field?.strategyCapability.kind).toBe('switchable');
    expect(field?.childEntries.map(({ name }) => name)).toEqual(['x']);
  });

  it('reuses the strategy blueprint for the same verdict provider', () => {
    const schema = { type: 'object', properties: { x: { type: 'number' } } };
    const cache: NonNullable<Parameters<typeof blueprint>[1]>['cache'] =
      new WeakMap();
    const isTerminal = vi.fn(() => undefined);
    const first = blueprint(schema, { cache, isTerminal });
    const second = blueprint(schema, { cache, isTerminal });
    expect(second).toBe(first);
    expect(blueprint(schema, { cache, isTerminal: () => true })).not.toBe(
      first,
    );
    expect(isTerminal.mock.calls).toHaveLength(1);
  });

  it('constructs a selected host across a disagreement and preserves potential children', () => {
    const schema = {
      type: 'object' as const,
      properties: { x: { type: 'number' as const } },
      presentation: { FieldInput: () => null },
      allOf: [{ controls: { active: '@.veto' }, options: { terminal: false } }],
    };
    const isTerminal = vi.fn((declaration: BlueprintSchema) =>
      typeof declaration === 'object' && declaration.presentation
        ? true
        : undefined,
    );
    const { root } = blueprint(schema, { isTerminal });
    expect(root.declarations.map(({ strategyVote }) => strategyVote)).toEqual([
      'terminal',
      'branch',
    ]);
    expect(root.childEntries.map(({ name }) => name)).toEqual(['x']);
    expect(isTerminal.mock.calls).toEqual([[schema], [schema.allOf[0]]]);
    const mounted = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: { x: 2 },
      context: { veto: true },
      isTerminal,
    });
    expect(mounted.strategy).toBe('branch');
    expect(mounted.find('/x')?.value).toBe(2);
  });

  it('captures a shared declaration once through reference reuse and recursion', () => {
    const target = {
      type: 'object',
      properties: { next: { $ref: '#/$defs/editor' } },
      presentation: { FieldInput: () => null },
      allOf: [{ controls: { active: '@.open' }, options: { terminal: false } }],
    };
    const schema = {
      type: 'object',
      properties: {
        left: { $ref: '#/$defs/editor' },
        right: { $ref: '#/$defs/editor' },
      },
      $defs: { editor: target },
    };
    const isTerminal = vi.fn((declaration: BlueprintSchema) =>
      declaration === target ? true : undefined,
    );
    const { root } = blueprint(schema, {
      isTerminal,
    });
    const [left, right] = root.childEntries;
    expect(left.node).toBe(right.node);
    const [next] = left.node.childEntries;
    expect(next.name).toBe('next');
    next.node.materializeChildren?.();
    for (const edge of [left, right, next])
      expect(edge.declarations.map(({ strategyVote }) => strategyVote)).toEqual(
        [undefined, 'terminal', 'branch'],
      );
    expect(
      isTerminal.mock.calls.filter(([declaration]) => declaration === target),
    ).toHaveLength(1);
  });

  it('keeps unrelated container routes off a deciding union row', () => {
    const { root } = blueprint({
      type: 'object',
      properties: {
        choose: { type: 'boolean' },
        p: {
          type: ['object', 'array', 'string'],
          properties: { x: { type: 'number' } },
        },
      },
      allOf: [
        {
          controls: { active: './choose' },
          properties: { p: { type: ['object', 'string'] } },
        },
      ],
    });
    const { node } = root.childEntries.find(({ name }) => name === 'p')!;
    const narrow = node.declarations.find(({ gates }) => gates.length !== 0)!;
    expect(node.hasUnionLayoutChildren).toBe(true);
    expect(node.childEntries.map(({ name }) => name)).toEqual(['x']);
    expect(node.declarationRows?.get(narrow.id)?.hasUnionLayoutChildren).toBe(
      false,
    );
  });

  it('checks intrinsic strategy and discriminator errors during construction', () => {
    for (const [schema, code] of [
      [
        { type: 'number', options: { terminal: false } },
        FormErrorCode.TerminalOptionUnsupported,
      ],
      [
        {
          type: 'object',
          properties: { tag: { type: 'string' } },
          controls: { discriminator: 'tag' },
          oneOf: [
            { properties: { tag: { const: 'same' } } },
            { properties: { tag: { const: 'same' } } },
          ],
        },
        FormErrorCode.DiscriminatorMismatch,
      ],
    ] as const) {
      expect(() => blueprint(schema)).toThrow(
        expect.objectContaining({ code }),
      );
    }
  });
});

it('uses a gated property type while a typeless overlay vetoes its terminal vote', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        veto: { type: 'boolean' },
        p: {
          type: 'object',
          controls: { active: '/show' },
          properties: { x: { type: 'number' } },
          options: { terminal: true },
        },
      },
      allOf: [
        {
          controls: { active: './veto' },
          properties: { p: { options: { terminal: false } } },
        },
      ],
    },
    defaultValue: { show: true, veto: false, p: { x: 2 } },
  });
  const veto = root.find('/veto');
  if (!veto) throw new Error('Expected the veto field');
  const terminal = root.find('/p');
  expect(terminal?.strategy).toBe('terminal');
  expect(root.find('/p/x')).toBeNull();

  veto.setValue(true);
  expect(root.find('/p')).toBe(terminal);
  expect(terminal?.strategy).toBe('branch');
  expect(root.find('/p/x')?.value).toBe(2);
});
