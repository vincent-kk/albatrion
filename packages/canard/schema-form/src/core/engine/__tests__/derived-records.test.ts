import { expect, it } from 'vitest';

import {
  getBlueprintDerived,
  getHostDerived,
} from '../foundations/utils/cache/derivedRecords';
import { blueprint } from '../processes/compile';
import { getFeatureNodeIndex } from '../structures/blueprint';

it('keeps compiler creation facts outside enumerable blueprint observables', () => {
  const analysis = blueprint({
    type: 'object',
    properties: {
      source: { type: 'number' },
      target: { type: 'number', controls: { derived: '../source' } },
    },
  });
  const [expression] = analysis.expressions;
  expect(Object.keys(expression)).not.toContain('hasCompleteReads');
  expect(Reflect.get(expression, 'hasCompleteReads')).toBe(true);
});

it('retains one record per immutable key and starts without eager slots', () => {
  const first = {};
  const second = {};
  expect(Object.keys(getBlueprintDerived(first))).toEqual([]);
  expect(Object.keys(getHostDerived(first))).toEqual([]);
  expect(getBlueprintDerived(first)).toBe(getBlueprintDerived(first));
  expect(getHostDerived(first)).toBe(getHostDerived(first));
  expect(getBlueprintDerived(first)).not.toBe(getBlueprintDerived(second));
  expect(getHostDerived(first)).not.toBe(getHostDerived(second));
  expect(getBlueprintDerived(first)).not.toBe(getHostDerived(first));
});

it('fills only the requested blueprint slot and reuses its builder result', () => {
  const analysis = blueprint({
    type: 'object',
    properties: { value: { type: 'string', controls: { watch: '/value' } } },
  });
  const record = getBlueprintDerived(analysis);
  expect(Object.keys(record)).toEqual([]);
  const index = getFeatureNodeIndex(analysis);
  expect(index.watchNodes).toEqual(
    new Set([analysis.root.childEntries[0].node.id]),
  );
  expect(Object.keys(record)).toEqual(['featureNodeIndex']);
  expect(getFeatureNodeIndex(analysis)).toBe(index);
});
