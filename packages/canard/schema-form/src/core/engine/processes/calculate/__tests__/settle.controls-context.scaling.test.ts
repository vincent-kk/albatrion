import { describe, expect, it, vi } from 'vitest';

import * as arrayUtils from '@winglet/common-utils/array';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

// filid:contract settle-state-keys-context
describe('context state keys', () => {
  it('GOAL-011 state-key load does not search the expression array per sibling', () => {
    const [smallBuildCount, largeBuildCount] = [64, 640].map((childCount) => {
      const properties: Record<string, BlueprintSchema> = {};
      for (let index = 0; index < childCount; index++)
        properties[`child${index}`] = {
          type: 'string',
          controls: { visible: 'true' },
        };

      const { root, blueprint } = createTestTree({
        type: 'object',
        properties,
      });
      const find = vi.spyOn(Array.prototype, 'find');
      const nativeBuilds = vi.spyOn(Array.prototype, 'map');
      const helperBuilds = vi.spyOn(arrayUtils, 'map');
      try {
        loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
        expect(
          find.mock.contexts.filter(
            (target) => target === blueprint.expressions,
          ),
        ).toHaveLength(0);
        return (
          nativeBuilds.mock.contexts.filter(
            (target) => target === blueprint.expressions,
          ).length +
          helperBuilds.mock.calls.filter(
            ([target]) => target === blueprint.expressions,
          ).length
        );
      } finally {
        find.mockRestore();
        nativeBuilds.mockRestore();
        helperBuilds.mockRestore();
      }
    });
    expect(smallBuildCount).toBeGreaterThan(0);
    expect(largeBuildCount).toBe(smallBuildCount);
  });
});
