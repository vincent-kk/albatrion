import { expect, it } from 'vitest';

import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import { measureScenario } from './fixtures/measureScenario';
import { createFlatSchema } from './fixtures/scenarios/createFlatSchema';
import { createFlatValue } from './fixtures/scenarios/createFlatValue';
import { createLoopDiscovery } from './fixtures/scenarios/createLoopDiscovery';
import { requireNode } from './fixtures/scenarios/requireNode';

it.each([64, 256, 1_024])(
  'replays unchanged scalar loops after discovery without rebinding the whole root per loop at width %i',
  (size) => {
    const counts = measureScenario({
      description:
        'An array admits an item beside independently held scalar loops.',
      schema: createFlatSchema(
        size,
        { type: 'number', controls: { derived: './ ?? 0' } },
        {
          grow: { type: 'boolean' },
          items: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '../grow ? [7] : []' },
          },
        },
      ),
      initialValue: { grow: false, items: [], ...createFlatValue(size, 0) },
      prepare(root) {
        const grow = requireNode(root, '/grow');
        return () => {
          grow.setValue(true);
          expect(requireNode(root, '/items').value).toEqual([7]);
          expect(requireNode(root, `/v${size - 1}`).value).toBe(0);
        };
      },
    });
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.unreachedRestarts).toBe(0);
    expect(counts.sourceLookups).toBeLessThanOrEqual(5 * size);
  },
);

it('visits only the named loop bindings beside unreferenced siblings', () => {
  const counts = measureScenario(createLoopDiscovery(256));
  if (counts === 'over the time cap') throw new Error(counts);
  expect(counts.loopBindingVisits).toBe(14);
});
