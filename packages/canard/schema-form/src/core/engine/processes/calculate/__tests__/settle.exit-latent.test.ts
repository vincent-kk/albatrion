import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

describe('latent descendants of an exit', () => {

  it('WRITE-034 discards the original source on replacement and keeps the current sources on exit', () => {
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
    loadFieldNodeAtMount(
      root,
      { show: true, outer: { kind: 'a', value: 'held' } },
    );
    writeFieldNode(
      root.__childrenByName__!.outer.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/outer/value', 'string')).toBeUndefined();
    expect(
      root.__childrenByName__!.outer.__childrenByName__!.value.__value__,
    ).toBeUndefined();
    writeFieldNode(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/outer')).toEqual({ kind: 'b' });
    expect(hasRetainedSlotOwnSource(root, '/outer/value')).toBe(false);
    const { root: unswitched } = createTestTree(schema);
    loadFieldNodeAtMount(
      unswitched,
      { show: true, outer: { kind: 'a', value: 'held' } },
    );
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
