import { describe, expect, it, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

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
});
