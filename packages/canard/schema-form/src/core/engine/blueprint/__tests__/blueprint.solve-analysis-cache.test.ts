import { expect, it } from 'vitest';

import { blueprint } from '../blueprint';
import type { BlueprintCacheEntry } from '../types/blueprint';

it('reuses Solve blueprints without reusing a different shape analysis', () => {
  const schema = {
    type: ['object', 'string'],
    properties: { marker: { type: 'number' } },
  };
  const cache = new WeakMap<object, BlueprintCacheEntry[]>();
  const options = { deferRecursiveShape: true, bindUnionChildren: true, cache };
  const solvedShape = blueprint(schema, options);
  const recordShape = blueprint(schema, { cache });

  expect(blueprint(schema, options)).toBe(solvedShape);
  expect(blueprint(schema, { cache, deferRecursiveShape: false })).toBe(
    recordShape,
  );
  expect(solvedShape.root.childEntries.map(({ name }) => name)).toEqual([
    'marker',
  ]);
  expect(recordShape.root.childEntries).toEqual([]);
  expect(
    blueprint(schema, { ...options, deferRecursiveShape: false }),
  ).not.toBe(solvedShape);
  expect(blueprint(schema, { ...options, bindUnionChildren: false })).not.toBe(
    solvedShape,
  );
  expect(cache.get(schema)).toHaveLength(4);
});
