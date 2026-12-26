import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import type { BlueprintSchema } from '@/schema-form/core/engine/structures/blueprint';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

describe('latent descendants of an exit', () => {
  it('WRITE-034 keeps the source of a field whose type changes, also on exit', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        outer: {
          type: 'object',
          controls: {
            active: '../show',
            discriminator: 'kind',
          },
          properties: { kind: { type: 'string' } },
          oneOf: [
            {
              properties: {
                kind: { type: 'string', const: 'a' },
                value: { type: 'string' },
              },
            },
            {
              properties: {
                kind: { type: 'string', const: 'b' },
                value: { type: 'number' },
              },
            },
          ],
        },
      },
    };
    const { root } = createTestTree(schema);
    loadFieldNodeAtMount(root, {
      show: true,
      outer: { kind: 'a', value: 'held' },
    });
    writeFieldNode(
      root.__childrenByName__!.outer.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__!.outer.__childrenByName__!.value.__value__,
    ).toBeUndefined();
    writeFieldNode(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/outer')).toEqual({
      kind: 'b',
      value: 'held',
    });
    const { root: unswitched } = createTestTree(schema);
    loadFieldNodeAtMount(unswitched, {
      show: true,
      outer: { kind: 'a', value: 'held' },
    });
    writeFieldNode(
      unswitched.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(unswitched, '/outer')).toEqual({
      kind: 'a',
      value: 'held',
    });
  });
});
