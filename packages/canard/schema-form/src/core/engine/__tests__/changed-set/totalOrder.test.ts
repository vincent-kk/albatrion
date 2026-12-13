// Design 4 section 5 scene b: the total order. A comparator written from MODEL.md line 80 (rank
// vectors level by level with a prefix first, item positions inside the rank, then layout
// preorder) must reproduce, without leaving a tie to a stable sort, the iteration of
// view.fields, the injects, the derived advances and the lineage advances on corpus K and on two
// added forms (a list of objects two levels deep and a mixed container).
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createOrderScenes } from './fixtures/order/createOrderScenes';
import {
  type TotalOrderObservation,
  observeTotalOrder,
} from './fixtures/order/observeTotalOrder';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Members checked per collection over every scene, pinned so that an empty check is visible. */
const CHECKED: Readonly<Record<string, number>> = {
  fields: 10_840,
  injects: 74,
  'derived advances': 421,
  'lineage advances': 1_165,
};

/** Adjacent members whose order the comparator does not reproduce, by scene. */
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {};

const scenes = [...createCorpus(), ...createOrderScenes()];
const observations = new Map<string, Promise<TotalOrderObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeTotalOrder(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('iteration orders against the comparator from the model', () => {
  for (const scene of scenes) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: the comparator does not reproduce an order in' : 'the comparator reproduces every order in'} ${scene.name}`, async () => {
      expect((await observe(scene)).mismatches).toEqual(refuted ?? []);
    });
  }
});

it('checks every collection of every scene', async () => {
  const checked: Record<string, number> = {};
  for (const scene of scenes)
    for (const [collection, size] of Object.entries(
      (await observe(scene)).checked,
    ))
      checked[collection] = (checked[collection] ?? 0) + size;
  expect(checked).toEqual(CHECKED);
});

// A lineage advance can create an instance that is not live in the view it comes with, so the
// view gives it no rank; these are listed, not judged.
it('lists the members the view cannot key', async () => {
  const unkeyed: string[] = [];
  for (const scene of scenes)
    for (const line of (await observe(scene)).unkeyed)
      unkeyed.push(`${scene.name}: ${line}`);
  expect(unkeyed).toEqual([
    'facts x7 the gate on the defaulted child: load solve 1 lineage advances: created instance 3',
  ]);
});
