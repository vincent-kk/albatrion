// A published reading never hands out an older object than the one its parent's assembled output
// holds: on corpus K, after every Solve, for each live reading whose output is an object, the
// member of the parent reading's output at the child's key is that same object, and the same holds
// for `localOutput`. A kept reading that held an equal but older object breaks this (the reference
// revival of settle-reference-revival P-25 reads it through the public nodes).
import { expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Whether a value is an object a parent's output can hold by reference. */
const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

it('every object output of a live reading is the member its parent output holds, on K', async () => {
  const mismatches: string[] = [];
  let compared = 0;
  for (const scene of createCorpus()) {
    const { differences } = await observeFullWalk(scene, {
      inspect: ({ product }, label) => {
        if (!product) return;
        const { fields } = product.view;
        for (const reading of fields.values()) {
          const parent = reading.parent === undefined ? undefined : fields.get(reading.parent);
          const key = reading.path.at(-1);
          if (!parent || key === undefined) continue;
          for (const member of ['output', 'localOutput'] as const) {
            const child = reading[member];
            const container = parent[member];
            if (!isObject(child) || !isObject(container)) continue;
            compared++;
            if (Reflect.get(container, key) !== child)
              mismatches.push(`${scene.name} ${label} ${reading.context.dataPath} ${member}`);
          }
        }
      },
    });
    expect(differences).toEqual([]);
  }
  expect({ compared, mismatches }).toEqual({ compared: 364, mismatches: [] });
});
