// Design 4 section 5 scene b: the total order. A comparator written from MODEL.md line 80 (rank
// vectors level by level with a prefix first, item positions inside the rank, then layout
// preorder) must reproduce, without leaving a tie to a stable sort, the iteration of
// view.fields, the injects, the derived advances and the lineage advances on corpus K and on two
// added forms (a list of objects two levels deep and a mixed container).
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { REFUTATIONS, scenes, observe } from './fixtures/totalOrder.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Members checked per collection over every scene, pinned so that an empty check is visible. */
const CHECKED: Readonly<Record<string, number>> = {
  fields: 10_840,
  injects: 74,
  'derived advances': 421,
  'lineage advances': 1_165,
};

describe('iteration orders against the comparator from the model', () => {
  for (const scene of scenes.filter((scene) => isScaleScene(scene))) {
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
