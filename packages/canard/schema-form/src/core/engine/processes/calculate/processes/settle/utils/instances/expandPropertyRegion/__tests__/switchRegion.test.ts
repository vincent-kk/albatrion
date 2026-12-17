import { expect, it, vi } from 'vitest';

import { createEngine } from '@/schema-form/core/engine/__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '@/schema-form/core/engine/__tests__/differential-probe/engine/runBoundary';

/** The queued front and the current minimum at each rank-changing rebind. */
const queueFronts = vi.hoisted(
  () => [] as { first: string | undefined; minimum: string }[],
);

vi.mock('../switchRegion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../switchRegion')>();
  const switchRegion: typeof actual.switchRegion = (form, id, region, map) => {
    const hasQueuedRankChange =
      form.rank[id] !== region.rank[0] && form.heap.toArray().includes(id);
    actual.switchRegion(form, id, region, map);
    if (!hasQueuedRankChange || form.heap.size < 2) return;

    const entries = form.heap.toArray();
    const minimum = entries.reduce((lowest, entry) =>
      form.rank[entry] < form.rank[lowest] ? entry : lowest,
    );
    const first = form.heap.peek();
    queueFronts.push({
      first:
        first === undefined ? undefined : form.template[first].key[form.local[first]],
      minimum: form.template[minimum].key[form.local[minimum]],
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
