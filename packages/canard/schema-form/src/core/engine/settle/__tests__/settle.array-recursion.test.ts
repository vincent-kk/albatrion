import { describe, expect, it } from 'vitest';

import { WriteOption } from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { settleFieldNodeItems as arrangeFieldNodeItems } from '../entries';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../entries';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Recursive items terminate at their empty children array (BLUEPRINT-030). */
const recursiveArraySchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    children: { type: 'array', items: { $ref: '#' } },
  },
};

// filid:contract settle-array-recursion
describe('BLUEPRINT-030 recursive array item expansion', () => {
  it('expands an empty item with referenced fields and an empty array base case', () => {
    const { root } = createTestTree(recursiveArraySchema);
    loadFieldNodeAtMount(root, { children: [{}] }, WriteOption.Overwrite);

    const item = root.__childrenByName__!.children.children![0];
    expect(item.__childrenByName__!.id.path).toBe('/children/0/id');
    expect(item.__childrenByName__!.children.path).toBe('/children/0/children');
    expect(item.__childrenByName__!.children.children).toEqual([]);
    expect(item.__childrenByName__!.children.__value__).toEqual([]);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('pushes one referenced level per item without expanding empty child arrays', () => {
    const { root } = createTestTree(recursiveArraySchema);
    loadFieldNodeAtMount(root, { children: [] }, WriteOption.Overwrite);
    const children = root.__childrenByName__!.children;
    expect(children.children).toEqual([]);

    expect(arrangeFieldNodeItems(children, { kind: 'push', value: {} })).toBe(
      1,
    );
    const item = children.children![0];
    expect(item.__childrenByName__!.id.path).toBe('/children/0/id');
    const nestedChildren = item.__childrenByName__!.children;
    expect(nestedChildren.children).toEqual([]);
    expect(
      arrangeFieldNodeItems(nestedChildren, { kind: 'push', value: {} }),
    ).toBe(1);
    const nestedItem = nestedChildren.children![0];
    expect(nestedItem.__childrenByName__!.id.path).toBe(
      '/children/0/children/0/id',
    );
    expect(nestedItem.__childrenByName__!.children.children).toEqual([]);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('accepts object-property-only self recursion and grows it from supplied input as the reference does', () => {
    const schema = {
      type: 'object',
      properties: { next: { $ref: '#' } },
    } as const;
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      loadFieldNodeAtMount(
        root,
        { next: { next: {} } },
        WriteOption.Overwrite,
      );
      const second = root.__childrenByName__!.next.__childrenByName__!.next;
      expect(second.__childrenByName__!.next.path).toBe('/next/next/next');
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });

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
