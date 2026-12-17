import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Two gated item folds under one array host, the shape of `createItemFoldTree` without item controls.
 * @param keyword - Repeated template or first prefix position
 * @returns Authored record schema
 */
const itemFolds = (keyword: 'items' | 'prefixItems'): BlueprintSchema => ({
  type: 'object',
  properties: {
    a: { type: 'boolean' },
    b: { type: 'boolean' },
    list: {
      type: 'array',
      allOf: [
        {
          controls: { active: '../a' },
          [keyword]:
            keyword === 'items' ? { type: 'string' } : [{ type: 'string' }],
        },
        {
          controls: { active: '../b' },
          [keyword]:
            keyword === 'items' ? { type: 'number' } : [{ type: 'number' }],
        },
      ],
    },
  },
});

describe('array item fold selection', () => {
  it.each(['items', 'prefixItems'] as const)(
    '%s reads later-fold latent source while the slot has no live node',
    (keyword) => {
      const schema = itemFolds(keyword);
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(
          root,
          { a: false, b: true, list: [42] },
          WriteOption.Overwrite,
        );
        const flag = root.__childrenByName__!.b;
        writeSettlementFixture(
          flag,
          false,
          FieldNodeWriteKind.CallerReplace,
          WriteOption.Overwrite,
        );
        expect(root.__childrenByName__!.list.children).toHaveLength(0);
        writeSettlementFixture(
          flag,
          true,
          FieldNodeWriteKind.CallerReplace,
          WriteOption.Overwrite,
        );
      });
    },
  );
});
