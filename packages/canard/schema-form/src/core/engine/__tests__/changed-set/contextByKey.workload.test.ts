// Design 4 section 5 scene a: the handler context by key. After every Solve of corpus K, each
// live reading's parentValue, parentJSONSchema, rootValue, rootJSONSchema and context, as the handler
// context read from that view gives them, must be the values read by key from the same sealed view;
// two exit resolvers pin the key order every resolver receives: the model's, `context` last.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { corpus, observe } from './fixtures/contextByKey.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Live readings compared over corpus K, pinned so that a shrinking corpus is visible. */
const READINGS_COMPARED = 10_522;

describe('each live context against a keyed read of the same view', () => {
  for (const scene of corpus.filter((scene) => isScaleScene(scene)))
    it(`every context member equals the keyed read in ${scene.name}`, async () => {
      const observed = await observe(scene);
      expect(observed.differences).toEqual([]);
      expect(observed.readings).toBeGreaterThan(0);
    });
});

it('compares the context of every live reading of every Solve of the corpus', async () => {
  let readings = 0;
  for (const scene of corpus) readings += (await observe(scene)).readings;
  expect(readings).toBe(READINGS_COMPARED);
});
