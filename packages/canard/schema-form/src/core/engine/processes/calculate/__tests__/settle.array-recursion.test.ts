import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeItems as arrangeFieldNodeItems } from '../processes/translate';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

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
  it('expands an empty item with referenced fields and an absent array as the base case', () => {
    const { root } = createTestTree(recursiveArraySchema);
    loadFieldNodeAtMount(root, { children: [{}] });

    const item = root.__childrenByName__!.children.children![0];
    expect(item.__childrenByName__!.id.path).toBe('/children/0/id');
    expect(item.__childrenByName__!.children.path).toBe('/children/0/children');
    expect(item.__childrenByName__!.children.children).toEqual([]);
    expect(item.__childrenByName__!.children.__value__).toBeUndefined();
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('pushes one referenced level per item without expanding empty child arrays', () => {
    const { root } = createTestTree(recursiveArraySchema);
    loadFieldNodeAtMount(root, { children: [] });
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

  it('fails the load of an object that contains itself without a condition', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: { next: { $ref: '#' } },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { next: { next: {} } }),
    ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      exceededBudget: 'structure',
    });
  });
});
