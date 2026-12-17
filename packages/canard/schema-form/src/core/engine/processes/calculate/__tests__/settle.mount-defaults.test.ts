import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

describe('mount defaults', () => {
  it('assembles independent leaf defaults in authored and delivery order', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        nested: {
          type: 'object',
          properties: {
            b: { type: 'number', default: 2 },
            a: { type: 'string', default: 'a' },
          },
        },
        last: { type: 'boolean', default: false },
      },
    });
    settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ nested: { b: 2, a: 'a' }, last: false });
    expect(root.__value__).toBe(root.__outputValue__);
    expect(
      [...(root.runtime.deliveries ?? [])].map((node) => node.path),
    ).toEqual(['', '/nested', '/nested/b', '/nested/a', '/last']);
    expect(root.runtime.misfitRecords).toEqual([]);
  });

  it('preserves input priority, container defaults, suppression and dependent defaults', () => {
    const scalar = createTestTree({ type: 'string', default: 'scalar' }).root;
    settleFieldNodeMount(scalar, undefined, WriteOption.Overwrite);
    expect(scalar.__value__).toBe('scalar');
    const schema = {
      type: 'object' as const,
      properties: {
        a: { type: 'number' as const, default: 1 },
        group: {
          type: 'object' as const,
          default: { b: 'container' },
          properties: {
            b: { type: 'string' as const, default: 'leaf' },
          },
        },
      },
    };
    const { root } = createTestTree(schema);
    settleFieldNodeMount(root, { a: 9 }, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ a: 9, group: { b: 'container' } });
    const suppressed = createTestTree(schema).root;
    settleFieldNodeMount(
      suppressed,
      undefined,
      WriteOption.DisableAutomaticWrites,
    );
    expect(suppressed.__childrenByName__!.a.__value__).toBeUndefined();
    expect(
      suppressed.__childrenByName__!.group.__childrenByName__!.b.__value__,
    ).toBeUndefined();
    const dependent = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'number', default: 1 },
        b: { type: 'number', controls: { derived: '../a + 1' } },
      },
    }).root;
    settleFieldNodeMount(dependent, undefined, WriteOption.Overwrite);
    expect(dependent.__value__).toEqual({ a: 1, b: 2 });
  });

  it('keeps static nodes, property order, defaults, references and unsubscribed revisions', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        'a/b': { type: 'number', default: 7 },
        group: {
          type: 'object',
          properties: { leaf: { type: 'string', default: 'x' } },
        },
      },
    });
    settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ 'a/b': 7, group: { leaf: 'x' } });
    expect(root.children?.map((node) => node.name)).toEqual(['a/b', 'group']);
    const child = root.__childrenByName__!['a/b'];
    expect(child.path).toBe('/a~1b');
    const value = root.__value__;
    const children = root.children;
    const revision = child.__revisionLedger__[FieldNodeEventType.UpdateValue];
    writeFieldNode(child, 7, FieldNodeWriteKind.Input, WriteOption.Overwrite);
    expect(root.__value__).toBe(value);
    expect(root.children).toBe(children);
    writeFieldNode(child, 8, FieldNodeWriteKind.Input, WriteOption.Overwrite);
    expect(child.__revisionLedger__[FieldNodeEventType.UpdateValue]).toBe(
      revision + 1,
    );
    expect(root.__childrenByName__!['a/b']).toBe(child);
  });

  it('preserves parent default priority and existing descendant sources', () => {
    const definition: BlueprintSchema = {
      type: 'object',
      properties: {
        group: {
          type: 'object',
          default: { value: 'parent' },
          properties: {
            value: { type: 'string', default: 'child' },
          },
        },
      },
    };
    const { root } = createTestTree(definition);
    settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ group: { value: 'parent' } });
    settleFieldNodeMount(
      root,
      { group: { value: 'existing' } },
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ group: { value: 'existing' } });
  });
});
