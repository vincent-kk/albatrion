import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { step } from '../../__tests__/step-reference/step';
import type { State } from '../../__tests__/step-reference/types';
import type { AuthoredSchema } from '../../types/jsonSchema';
import { SettlementRecord } from '../utils/modelState/SettlementRecord';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Items that each hold a nested string array. */
const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: { tags: { type: 'array', items: { type: 'string' } } },
  },
} satisfies AuthoredSchema;

/**
 * Read the load snapshot the mounted settlement keeps, without copying it.
 * @param root - Mounted root node
 * @returns The aligned snapshot held by the settlement state
 */
const loadSnapshotOf = (root: object): unknown => {
  const record = Reflect.get(Reflect.get(root, 'runtime'), 'settlementState');
  if (!(record instanceof SettlementRecord))
    throw Error('Expected a mounted settlement');
  return record.state.loadSnapshot;
};

describe('the load snapshot when nested arrays resize', () => {
  it('M28 aligns nested and sibling hosts and keeps unchanged sibling elements by reference', () => {
    const shared = { tags: ['a'] };
    const snapshot = [
      shared,
      { tags: ['b', 'c'] },
      { tags: ['d'] },
      { tags: ['e'] },
      shared,
    ];
    const written = [
      { tags: ['x', 'y'] },
      { tags: ['z'] },
      { tags: ['q', 'r', 's'] },
      { tags: ['e'] },
      { tags: ['a'] },
    ];
    let reference: State | undefined;
    for (const operation of [
      { kind: 'load' as const, value: snapshot },
      { kind: 'reset' as const, path: '' },
      { path: '', value: written },
    ])
      reference = step(SCHEMA, reference, operation).state;
    runOnStepReference(SCHEMA, () => {
      const root = nodeFromJSONSchema({
        jsonSchema: SCHEMA,
        defaultValue: snapshot,
      });
      root.resetSubtree();
      const before = Object(loadSnapshotOf(root));
      root.setValue(written);
      const result = loadSnapshotOf(root);
      expect(result).toEqual(reference?.loadSnapshot);
      expect(result).toEqual([
        { tags: ['a', undefined] },
        { tags: ['b'] },
        { tags: ['d', undefined, undefined] },
        { tags: ['e'] },
        shared,
      ]);
      expect(Reflect.get(Object(result), 0)).not.toBe(before[0]);
      expect(Reflect.get(Object(result), 1)).not.toBe(before[1]);
      expect(Reflect.get(Object(result), 3)).toBe(before[3]);
      expect(Reflect.get(Object(result), 4)).toBe(before[4]);
    });
  });
});
