import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** A derived field beside an `allOf` branch whose default feeds a second derived field. */
const SCHEMA: BlueprintSchema = {
  type: 'object',
  properties: {
    source: { type: 'number' },
    enabled: { type: 'boolean' },
    target: { type: 'number', controls: { derived: '../source + 1' } },
  },
  allOf: [
    {
      controls: { active: './enabled' },
      properties: {
        fresh: { type: 'number', default: 4 },
        out: { type: 'number', controls: { derived: '../fresh * 2' } },
      },
    },
  ],
};

describe('one write converges when a gate opens, a default fills and a later derived rule re-enters', () => {
  it('re-enters derive after transition fills even when an earlier round was terminal', () => {
    runOnStepReference(SCHEMA, () => {
      const { root } = createTestTree(SCHEMA);
      settleFieldNodeMount(
        root,
        { source: 1, enabled: false },
        WriteOption.Overwrite,
      );
      writeSettlementFixture(
        root,
        { source: 2, enabled: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      expect(root.__outputValue__).toEqual({
        source: 2,
        enabled: true,
        target: 3,
        fresh: 4,
        out: 8,
      });
    });
  });
});
