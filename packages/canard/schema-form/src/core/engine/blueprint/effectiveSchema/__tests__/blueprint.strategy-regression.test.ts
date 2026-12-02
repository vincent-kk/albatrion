import { describe, expect, it, vi } from 'vitest';

import { FormErrorCode } from '../../../../../errors';
import { blueprint } from '../../blueprint';
import type { BlueprintSchema } from '../../types/schema';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';
import { selectEffectiveDeclarations } from '../utils/merge/selectEffectiveDeclarations';

describe('declaration-only strategy regression', () => {
  it('does not apply branch overlay terminal hints to a static host', () => {
    const node = blueprint({
      type: 'object',
      oneOf: [{ options: { terminal: true } }],
    }).root;
    expect(node.strategy).toBe('branch');
    expect(mergeEffectiveSchema(node, []).schema).not.toHaveProperty(
      'options.terminal',
    );
  });

  it('binds the editor vote to the sole selected property facet', () => {
    const { root } = blueprint(
      {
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
      },
      {
        useSelectedStrategy: true,
        isTerminal: (schema) =>
          typeof schema === 'object' && schema.presentation ? true : undefined,
      },
    );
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
    expect(node.strategy).toBe('branch');
    expect(
      mergeEffectiveSchema(
        node,
        node.declarations.map((declaration) => declaration.id),
      ).schema,
    ).not.toHaveProperty('options.terminal');
  });

  it('isolates the public and selected blueprints in one cache', () => {
    const schema = { type: 'object', properties: { x: { type: 'number' } } };
    const cache: NonNullable<Parameters<typeof blueprint>[1]>['cache'] =
      new WeakMap();
    const isTerminal = vi.fn(() => undefined);
    const ordinary = blueprint(schema, { cache, isTerminal });
    const selected = blueprint(schema, {
      cache,
      isTerminal,
      useSelectedStrategy: true,
    });
    expect(ordinary).not.toBe(selected);
    expect(ordinary.useSelectedStrategy).toBeUndefined();
    expect(selected.useSelectedStrategy).toBe(true);
    expect(
      blueprint(schema, { cache, isTerminal, useSelectedStrategy: false }),
    ).toBe(ordinary);
    expect(
      blueprint(schema, { cache, isTerminal, useSelectedStrategy: true }),
    ).toBe(selected);
    expect(isTerminal.mock.calls).toHaveLength(2);
  });

  it('constructs a selected host across a disagreement and preserves potential children', () => {
    const schema = {
      type: 'object',
      properties: { x: { type: 'number' } },
      presentation: { FieldInput: () => null },
      allOf: [{ controls: { active: '@.veto' }, options: { terminal: false } }],
    };
    const isTerminal = vi.fn((declaration: BlueprintSchema) =>
      typeof declaration === 'object' && declaration.presentation
        ? true
        : undefined,
    );
    expect(() => blueprint(schema, { isTerminal })).toThrow(
      expect.objectContaining({ code: FormErrorCode.TerminalStrategyMismatch }),
    );
    isTerminal.mockClear();
    const { root } = blueprint(schema, {
      isTerminal,
      useSelectedStrategy: true,
    });
    expect(root.declarations.map(({ strategyVote }) => strategyVote)).toEqual([
      'terminal',
      'branch',
    ]);
    expect(root.childEntries.map(({ name }) => name)).toEqual(['x']);
    expect(isTerminal.mock.calls).toEqual([[schema], [schema.allOf[0]]]);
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
      useSelectedStrategy: true,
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
    const { root } = blueprint(
      {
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
      },
      { useSelectedStrategy: true },
    );
    const { node } = root.childEntries.find(({ name }) => name === 'p')!;
    const narrow = node.declarations.find(({ gates }) => gates.length !== 0)!;
    expect(node.hasUnionLayoutChildren).toBe(true);
    expect(node.childEntries.map(({ name }) => name)).toEqual(['x']);
    expect(node.declarationRows?.get(narrow.id)?.hasUnionLayoutChildren).toBe(
      false,
    );
  });

  it('checks intrinsic strategy and discriminator errors in selected mode', () => {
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
      expect(() => blueprint(schema, { useSelectedStrategy: true })).toThrow(
        expect.objectContaining({ code }),
      );
    }
  });
});
