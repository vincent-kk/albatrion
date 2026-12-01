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
 * @returns The original data held by the settlement state
 */
const loadSnapshotOf = (root: object): unknown => {
  const record = Reflect.get(Reflect.get(root, 'runtime'), 'settlementState');
  if (!(record instanceof SettlementRecord))
    throw Error('Expected a mounted settlement');
  return record.state.loadSnapshot;
};

describe('the load snapshot when nested arrays resize', () => {
  it('keeps the load data and its nested references when sibling arrays resize', () => {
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
      const before = loadSnapshotOf(root);
      root.setValue(written);
      const result = loadSnapshotOf(root);
      expect(result).toEqual(reference?.loadSnapshot);
      expect(result).toEqual(snapshot);
      expect(result).toBe(before);
      expect(root.find('/0/tags/1')?.defaultValue).toBeUndefined();
      expect(root.find('/1/tags/0')?.defaultValue).toBe('b');
      expect(root.find('/2/tags/2')?.defaultValue).toBeUndefined();
    });
  });
});
