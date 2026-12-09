// Design 3 section 4 scene 3: a committed reading is a fixed point. After every operation of
// corpus K one more Solve runs on the committed sources and memory with nothing held, and
// every member of every reading is compared by content with state.baseline.fields.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import {
  type FixedPointObservation,
  observeFixedPoint,
} from './fixtures/fixedPoint/observeFixedPoint';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Members of committed readings a fresh Solve does not reproduce, with both values. */
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'facts s2c branch closes to terminal and reopens': [
    '1 /on <- true operation 1 /c terminalSource: committed {"value":{"k":"a"}}, fresh absent',
    '4 /on <- true operation 1 /c terminalSource: committed {"value":{"k":"b"}}, fresh absent',
  ],
};

const corpus = createCorpus();
const observations = new Map<string, Promise<FixedPointObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFixedPoint(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('a fresh Solve on the committed state against the committed readings', () => {
  for (const scene of corpus) {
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
