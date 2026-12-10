// Design 3 section 4 scene 3: a committed reading is a fixed point. After every operation of
// corpus K one more Solve runs on the committed sources and memory with nothing held, and
// every member of every reading is compared by content with state.baseline.fields.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { REFUTATIONS, corpus, observe } from './fixtures/committedFixedPoint.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('a fresh Solve on the committed state against the committed readings', () => {
  for (const scene of corpus.filter((scene) => isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    if (refuted)
      it(`refutes design 3: a committed reading is not a fixed point in ${scene.name}`, async () => {
        expect((await observe(scene)).differences).toEqual(refuted);
      });
    else
      it(`every committed reading is reproduced by a fresh Solve in ${scene.name}`, async () => {
        const observed = await observe(scene);
        expect(observed.differences).toEqual([]);
        expect(observed.operations).toBeGreaterThan(0);
      });
  }
});

it('compares the readings of every operation of the corpus', async () => {
  let operations = 0;
  let readings = 0;
  for (const scene of corpus) {
    const observed = await observe(scene);
    operations += observed.operations;
    readings += observed.readings;
  }
  expect({ operations, readings }).toEqual({
    operations: 195,
    readings: 6_385,
  });
});
