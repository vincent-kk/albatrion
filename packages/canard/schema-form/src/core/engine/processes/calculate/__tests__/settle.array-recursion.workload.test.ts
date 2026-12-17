import { describe, expect, it } from 'vitest';

import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

// filid:contract settle-array-recursion
describe('BLUEPRINT-030 recursive array item expansion', () => {

  it('keeps the settlement guard for a source-free gated object cycle inside an item', () => {
    const { root } = createTestTree({
      type: 'array',
      items: { $ref: '#/$defs/Node' },
      $defs: {
        Node: {
          type: 'object',
          if: { not: { required: ['stop'] } },
          then: { properties: { next: { $ref: '#/$defs/Node' } } },
        },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, [{}], WriteOption.Overwrite),
    ).toThrow(
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      }),
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'materialize',
    });
  });
});
