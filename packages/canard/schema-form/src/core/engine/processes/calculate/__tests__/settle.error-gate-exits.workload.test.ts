import { describe, expect, it, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

// filid:contract settle-gates-error-exits
describe('throwing gate exit isolation', () => {
  it('SETTLE-017 active gates do not search the expression array per sibling', () => {
    const properties: Record<string, BlueprintSchema> = {
      source: { type: 'string' },
    };
    for (let index = 0; index < 64; index++)
      properties[`child${index}`] = {
        type: 'string',
        controls: {
          active: '../source !== "off"',
        },
      };
    const { root, blueprint } = createTestTree({ type: 'object', properties });
    const find = vi.spyOn(Array.prototype, 'find');
    try {
      loadFieldNodeAtMount(root, { source: 'on' }, WriteOption.Overwrite);
      expect(
        find.mock.contexts.filter((target) => target === blueprint.expressions),
      ).toHaveLength(0);
    } finally {
      find.mockRestore();
    }
  });
});
