import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { describe, expect, it, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
} from '../processes/translate';

// filid:contract settle-derive-locality
describe('derive rule locality', () => {

  it('SETTLE-017 leaf commit parses no unrelated derived baselines', () => {
    const parseCount = (size: number): number => {
      const properties: Record<string, BlueprintSchema> = {
        changed: { type: 'string' },
        source: { type: 'string' },
      };
      for (let index = 0; index < size; index++)
        properties[`target${index}`] = {
          type: 'string',
          controls: {
            derived: '../source',
          },
        };
      const { root } = createTestTree({ type: 'object', properties });
      loadFieldNodeAtMount(
        root,
        { source: 'A', changed: 'A' },
        WriteOption.Overwrite,
      );
      const parse = vi.spyOn(JSON, 'parse');
      try {
        writeFieldNode(
          root.__childrenByName__!.changed,
          'B',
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
    expect(small).toBe(0);
    expect(large).toBe(small);
  });
});
