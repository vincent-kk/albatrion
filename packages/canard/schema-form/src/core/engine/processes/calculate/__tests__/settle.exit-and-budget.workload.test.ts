import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-budget
describe('settle exits and budgets', () => {

  it('TEST-067 recursive expansion exhausts the materialization budget', () => {
    const schema = {
      $defs: {
        Node: {
          type: 'object',
          properties: {
            hasChild: { type: 'boolean' },
          },
          if: {
            not: {
              properties: { hasChild: { const: false } },
              required: ['hasChild'],
            },
          },
          then: {
            properties: { child: { $ref: '#/$defs/Node' } },
          },
        },
      },
      $ref: '#/$defs/Node',
    };
    const { root } = createTestTree(schema);
    expect(() =>
      writeFieldNode(
        root,
        { hasChild: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'materialize',
    });
  });
});
