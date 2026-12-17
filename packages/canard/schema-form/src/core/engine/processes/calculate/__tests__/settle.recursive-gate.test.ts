import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** A recursive object whose `next` occurrence is gated by its own host's `flag`. */
const LOOP: BlueprintSchema = {
  $defs: {
    loop: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        next: { $ref: '#/$defs/loop', controls: { active: '../flag' } },
      },
    },
  },
  $ref: '#/$defs/loop',
};

describe('gates of a recursive declaration', () => {
  it('SETTLE-045 memoizes a different L for the second recursive occurrence', () => {
    runOnStepReference(LOOP, () => {
      const { root } = createTestTree(LOOP);
      writeSettlementFixture(
        root,
        { flag: true, next: { flag: true, next: { flag: false } } },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      expect(
        root.__childrenByName__!.next.__childrenByName__?.next,
      ).toBeDefined();
    });
  });
});
