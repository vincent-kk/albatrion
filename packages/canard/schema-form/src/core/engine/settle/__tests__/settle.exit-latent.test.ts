import { describe, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../entries';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';

describe('latent descendant exit policies', () => {
  it('SETTLE-017 small exit parses no unrelated committed policies', () => {
    const parseCount = (size: number): number => {
      const properties: Record<string, BlueprintSchema> = {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: true,
          },
        },
      };
      for (let index = 0; index < size; index++)
        properties[`other${index}`] = {
          type: 'string',
          controls: {
            unsetOnInactive: 'false',
          },
        };
      const { root } = createTestTree({ type: 'object', properties });
      loadFieldNodeAtMount(
        root,
        { flag: true, secret: 'held' },
        WriteOption.Overwrite,
      );
      const parse = vi.spyOn(JSON, 'parse');
      try {
        writeFieldNode(
          root.__childrenByName__!.flag,
          false,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
        return parse.mock.calls.length;
      } finally {
        parse.mockRestore();
      }
    };
    const small = parseCount(64);
    const large = parseCount(640);
    expect(large).toBe(small);
  });

  it('WRITE-038 simultaneous exit reads the previous committed policy value', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        clear: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: '../clear',
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, clear: false, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { flag: false, clear: true },
      FieldNodeWriteKind.CallerPartial,
      WriteOption.Merge,
    );
    expect(root.__childrenByName__?.secret).toBeUndefined();
    expect(readRetainedSlotSource(root, '/secret', 'string')).toBe('held');
  });

  it('WRITE-038 updates a node expression while that node remains in shape', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        clear: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: '../clear',
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, clear: false, secret: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.clear,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('WRITE-034 shares one source across alternative kinds and clears it with the selected alternative unset rule', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        outer: {
          type: 'object',
          controls: {
            active: '../show',
            discriminator: 'kind',
            unsetOnInactive: true,
          },
          properties: { kind: { type: 'string' } },
          oneOf: [
            {
              properties: {
                kind: { type: 'string', const: 'a' },
                value: { type: 'string', controls: { unsetOnInactive: false } },
              },
            },
            {
              properties: {
                kind: { type: 'string', const: 'b' },
                value: { type: 'number', controls: { unsetOnInactive: true } },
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
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.outer.__childrenByName__!.kind,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/outer/value', 'string')).toBe('held');
    expect(
      root.__childrenByName__!.outer.__childrenByName__!.value.__value__,
    ).toBe('held');
    writeFieldNode(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/outer/value')).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/outer/value')).toBe(false);
    const { root: unswitched } = createTestTree(schema);
    loadFieldNodeAtMount(
      unswitched,
      { show: true, outer: { kind: 'a', value: 'held' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      unswitched.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(unswitched, '/outer/value')).toBe('held');
  });

  it('WRITE-034 retains an already inactive source after a suppressed exit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: {
            active: '../show',
            unsetOnInactive: true,
          },
          properties: {
            gate: { type: 'boolean' },
            secret: {
              type: 'string',
              controls: {
                active: '../gate',
                unsetOnInactive: '../gate',
              },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      {
        show: true,
        branch: {
          gate: true,
          secret: 'held',
        },
      },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.branch.__childrenByName__!.gate,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.DisableAutomaticWrites,
    );
    expect(readRetainedSlotSource(root, '/branch/secret', 'string')).toBe(
      'held',
    );
    writeFieldNode(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/branch/secret', 'string')).toBe(
      'held',
    );
  });
});
