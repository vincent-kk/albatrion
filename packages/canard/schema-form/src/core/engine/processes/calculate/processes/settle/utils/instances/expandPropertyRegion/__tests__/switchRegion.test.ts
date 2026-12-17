import { expect, it, vi } from 'vitest';

import { createEngine } from '@/schema-form/core/engine/__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '@/schema-form/core/engine/__tests__/differential-probe/engine/runBoundary';

/** The queued front and the current minimum at each rank-changing rebind. */
const queueFronts = vi.hoisted(
  () => [] as { first: string | undefined; minimum: string }[],
);

vi.mock('../switchRegion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../switchRegion')>();
  const switchRegion: typeof actual.switchRegion = (state, id, region, map) => {
    const hasQueuedRankChange =
      state.rank[id] !== region.rank[0] && state.heap.toArray().includes(id);
    actual.switchRegion(state, id, region, map);
    if (!hasQueuedRankChange || state.heap.size < 2) return;

    const entries = state.heap.toArray();
    const minimum = entries.reduce((lowest, entry) =>
      state.rank[entry] < state.rank[lowest] ? entry : lowest,
    );
    const first = state.heap.peek();
    queueFronts.push({
      first:
        first === undefined ? undefined : state.template[first].key[state.local[first]],
      minimum: state.template[minimum].key[state.local[minimum]],
    });
  };
  return { switchRegion };
});

it('keeps the lowest-ranked queued occurrence first after expanding a recursive property', () => {
  const data = { next: {} };
  const engine = createEngine({
    name: 'recursive property reorders queued equations',
    schema: {
      type: 'object',
      properties: {
        next: { $ref: '#', controls: { derived: 'undefined' } },
        watched: { type: 'number', controls: { derived: '42' } },
      },
    },
    data,
  });
  expect(
    runBoundary(engine, { kind: 'load', value: data }, true, undefined).exit,
  ).toEqual({ threw: false });
  expect(queueFronts).toEqual([{ first: 'watched', minimum: 'watched' }]);
});
