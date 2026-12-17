import { describe, expect, it } from 'vitest';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Write a value to a node as input through the settlement entry.
 * @param node - Node written
 * @param value - Value written
 */
const input = (node: PlainNode, value: unknown): void =>
  writeSettlementFixture(
    node,
    value,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );

/**
 * Mount a form with an empty source through the settlement entry.
 * @param schema - Authored schema
 * @returns The mounted root
 */
const mount = (schema: BlueprintSchema): PlainNode => {
  const { root } = createTestTree(schema);
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  return root;
};

/**
 * Two `oneOf` branches selected by a boolean `kind`, each declaring one string child.
 * @param names - Child declared by the `false` branch and by the `true` branch; equal names declare the same child
 * @param properties - Further fixed properties beside `kind`
 * @returns Authored record schema
 */
const switchOn = (
  names: readonly [string, string],
  properties: Record<string, BlueprintSchema> = {},
): BlueprintSchema => ({
  type: 'object',
  properties: { kind: { type: 'boolean', default: false }, ...properties },
  oneOf: [false, true].map((kind) => ({
    controls: { active: `./kind === ${kind}` },
    properties: { [names[kind ? 1 : 0]]: { type: 'string' } },
  })),
});

describe('presence changes across branch switches', () => {
  it('keeps actual multi-round dynamic key order instead of authored admission order', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { type: { type: 'boolean', default: false } },
      allOf: [
        {
          controls: { active: './type && ./q === "on"' },
          properties: { p: { type: 'string', default: 'p' } },
        },
        {
          controls: { active: './type' },
          properties: { q: { type: 'string', default: 'on' } },
        },
      ],
    };
    runOnStepReference(schema, () => {
      const root = mount(schema);
      input(root.__childrenByName__!.type, true);
      expect(root.__value__).toEqual({ type: true, p: 'p', q: 'on' });
      input(root.__childrenByName__!.type, false);
    });
  });

  it('matches full presence traversal across a sibling switch', () => {
    const schema = switchOn(['a', 'b'], {
      pad_0: { type: 'number' },
      pad_1: { type: 'number' },
      pad_2: { type: 'number' },
    });
    runOnStepReference(schema, () => {
      const root = mount(schema);
      input(root.__childrenByName__!.kind, true);
      input(root.__childrenByName__!.kind, false);
    });
  });

  it('matches full presence traversal when a nullable prepared host is nullified and restored', () => {
    const schema: BlueprintSchema = {
      type: ['object', 'null'],
      properties: { kind: { type: 'boolean', default: false } },
      oneOf: [false, true].map((kind) => ({
        controls: { active: `./kind === ${kind}` },
        properties: { x: { type: 'string', default: String(kind) } },
      })),
    };
    runOnStepReference(schema, () => {
      const root = mount(schema);
      input(root.__childrenByName__!.kind, true);
      input(root, null);
      input(root, { kind: false });
    });
  });

  it('matches full presence traversal when a prepared host exits and re-enters', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { show: { type: 'boolean', default: true } },
      oneOf: [
        {
          controls: { active: './show' },
          properties: { host: switchOn(['x', 'x']) },
        },
      ],
    };
    runOnStepReference(schema, () => {
      const root = mount(schema);
      input(root.__childrenByName__!.host.__childrenByName__!.kind, true);
      input(root.__childrenByName__!.show, false);
      input(root.__childrenByName__!.show, true);
      expect(
        root.__childrenByName__!.host.__childrenByName__!.kind,
      ).toBeDefined();
    });
  });

  it('switches between branches declaring the same child without collecting presence or a schema event', () => {
    const schema = switchOn(['x', 'x']);
    const root = runOnStepReference(schema, () => {
      const root = mount(schema);
      input(root.__childrenByName__!.kind, true);
      const x = root.__childrenByName__!.x;
      const schemaEvents =
        x.__revisionLedger__[FieldNodeEventType.UpdateJsonSchema];
      input(root.__childrenByName__!.kind, false);
      expect(root.__childrenByName__!.x).toBe(x);
      expect(x.__revisionLedger__[FieldNodeEventType.UpdateJsonSchema]).toBe(
        schemaEvents,
      );
      return root;
    });
    const fresh = createTestTree(schema).root;
    settleFieldNodeMount(
      fresh,
      structuredClone(root.__value__),
      WriteOption.Overwrite,
    );
    expect(root.__value__).toEqual(fresh.__value__);
    expect(root.__outputValue__).toEqual(fresh.__outputValue__);
    expect(Object.keys(root.__childrenByName__!)).toEqual(
      Object.keys(fresh.__childrenByName__!),
    );
    expect(root.__childrenByName__!.x.__schema__.schema).toEqual(
      fresh.__childrenByName__!.x.__schema__.schema,
    );
  });
});
