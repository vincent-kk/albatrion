import { describe, expect, it } from 'vitest';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Gated host with fixed siblings and one fresh payload per admitted branch.
 * @param siblings - Number of fixed string siblings beside `kind`
 * @param branches - Number of `oneOf` branches, branch `i` admitted while `kind` is `i`
 * @returns Authored record schema
 */
const hostSchema = (siblings: number, branches = 2): BlueprintSchema => ({
  type: 'object',
  properties: {
    kind: { type: 'number', default: 0 },
    ...Object.fromEntries(
      Array.from({ length: siblings }, (_, index) => [
        `fixed_${index}`,
        { type: 'string', default: `fixed_${index}` },
      ]),
    ),
  },
  oneOf: Array.from({ length: branches }, (_, index) => ({
    controls: { active: `./kind === ${index}` },
    properties: { [`payload_${index}`]: { type: 'number', default: index } },
  })),
});

/**
 * Mount a host with an empty source, compared with the reference together with the writes that follow.
 * @param schema - Authored host schema
 * @param then - Writes and expectations applied to the mounted root inside the compared history
 */
const onHost = (schema: BlueprintSchema, then: (root: PlainNode) => void) =>
  runOnStepReference(schema, () => {
    const { root } = createTestTree(schema);
    settleFieldNodeMount(root, {}, WriteOption.Overwrite);
    then(root);
  });

/**
 * Write a value to the host's `kind` as input.
 * @param root - Mounted host
 * @param kind - Branch index written
 */
const writeKind = (root: PlainNode, kind: number): void =>
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    kind,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );

describe('host lifetime preparation', () => {
  it('does not recheck gate expressions or budget membership on repeated writes', () => {
    onHost(hostSchema(0, 4), (root) => {
      writeKind(root, 1);
      writeKind(root, 2);
      writeKind(root, 3);
      expect(root.__childrenByName__!.payload_3.source).toBe(3);
      expect(root.__childrenByName__!.payload_2).toBeUndefined();
    });
  });

  it.each([0, 1, 3])(
    'does not republish static declaration IDs with %i fixed siblings',
    (siblings) => {
      onHost(hostSchema(siblings), (root) => {
        writeKind(root, 1);
        const fixed = root.__childrenByName__!.kind;
        writeKind(root, 0);
        expect(root.__childrenByName__!.kind).toBe(fixed);
        expect(root.__childrenByName__!.payload_0.source).toBe(0);
      });
    },
  );

  it('keeps previously published children, __childrenByName__ and value unchanged', () => {
    onHost(hostSchema(3), (root) => {
      writeKind(root, 1);
      const childrenByName = root.__childrenByName__!;
      const children = root.children!;
      const outputValue = root.__outputValue__;
      const names = Object.keys(childrenByName);
      const previousChildren = [...children];
      const previousOutputValue = structuredClone(outputValue);
      writeKind(root, 0);
      expect(Object.keys(childrenByName)).toEqual(names);
      expect(children).toEqual(previousChildren);
      expect(outputValue).toEqual(previousOutputValue);
      expect(root.__childrenByName__).not.toBe(childrenByName);
    });
  });
});
