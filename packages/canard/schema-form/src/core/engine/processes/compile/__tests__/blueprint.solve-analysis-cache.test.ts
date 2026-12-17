import { expect, it } from 'vitest';

import { blueprint } from '../blueprint';
import type { BlueprintCacheEntry } from '../../../structures/blueprint';

it('caches one analysis with declared union children', () => {
  const schema = {
    type: ['object', 'string'],
    properties: { marker: { type: 'number' } },
  };
  const cache = new WeakMap<object, BlueprintCacheEntry[]>();
  const analysis = blueprint(schema, { cache });
  expect(blueprint(schema, { cache })).toBe(analysis);
  expect(analysis.root.childEntries.map(({ name }) => name)).toEqual([
    'marker',
  ]);
  expect(cache.get(schema)).toHaveLength(1);
});
