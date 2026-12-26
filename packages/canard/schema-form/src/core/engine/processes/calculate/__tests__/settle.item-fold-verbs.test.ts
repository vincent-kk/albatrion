import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  settleFieldNodeItems,
  settleFieldNodeMount,
} from '../processes/translate';
import { readFormState } from './fixtures/readFormState';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

/**
 * Build the two exclusive item folds of `/list`: strings while `/a`, numbers while `/b`.
 * @param keyword - Fold keyword that carries the item schema
 * @returns The authored record schema
 */
const itemFoldSchema = (keyword: 'items' | 'prefixItems'): BlueprintSchema => ({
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

describe('array verbs with item folds', () => {
  it.each([
    { keyword: 'items', later: false },
    { keyword: 'items', later: true },
    { keyword: 'prefixItems', later: false },
    { keyword: 'prefixItems', later: true },
  ] satisfies readonly { keyword: 'items' | 'prefixItems'; later: boolean }[])(
    '$keyword push, insert, remove and update use the active fold, later=$later',
    ({ keyword, later }) => {
      const schema = itemFoldSchema(keyword);
      // Only the items form stays inside the step reference; a tuple has no place beyond its length.
      const run = keyword === 'items' ? runOnStepReference : runOnWaveReference;
      run(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, { a: !later, b: later, list: [] });
        const list = root.__childrenByName__!.list;
        expect(Object.keys(root.__childrenByName__!).sort()).toEqual([
          'a',
          'b',
          'list',
        ]);
        expect(list.children).toEqual([]);
        const first = later ? 7 : 'first';
        const inserted = later ? 8 : 'inserted';
        const updated = later ? 9 : 'updated';
        const kind = later ? 'number' : 'string';
        expect(settleFieldNodeItems(list, { kind: 'push', value: first })).toBe(
          1,
        );
        expect(list.__childrenByName__!['0'].blueprintNode.kind).toBe(kind);
        expect(list.__childrenByName__!['0'].source).toBe(first);
        expect(
          settleFieldNodeItems(list, {
            kind: 'insert',
            index: 0,
            value: inserted,
          }),
        ).toBe(2);
        expect(list.__childrenByName__!['0'].blueprintNode.kind).toBe(kind);
        expect(list.__childrenByName__!['0'].source).toBe(inserted);
        expect(settleFieldNodeItems(list, { kind: 'remove', index: 0 })).toBe(
          inserted,
        );
        expect(list.__childrenByName__!['0'].blueprintNode.kind).toBe(kind);
        expect(list.__childrenByName__!['0'].source).toBe(first);
        expect(
          settleFieldNodeItems(list, {
            kind: 'update',
            index: 0,
            value: updated,
          }),
        ).toBe(updated);
        expect(list.__childrenByName__!['0'].source).toBe(updated);
        expect(list.__value__).toEqual([updated]);
        expect([...root.runtime.misfitPaths]).toEqual([]);
        expect(readFormState(root).loadSnapshot).toMatchObject({
          list: [],
        });
      });
    },
  );
});
