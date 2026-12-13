// Design 4 section 5 scene m: the fixed point inside an operation. After every Solve of corpus K
// that held something, the same input with nothing held gives the same readings, member by
// member; an opening scope with a formula inside is added. Scene 3 compares only after commit.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { REFUTATIONS, scenes, observe } from './fixtures/solveFixedPoint.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('each Solve against the same input with nothing held', () => {
  for (const scene of scenes.filter((scene) => isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: a held Solve differs from an unheld one in' : 'every held Solve equals the unheld Solve in'} ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual(refuted ?? []);
    });
  }
});

it('compares the Solves of every scene', async () => {
  let solves = 0;
  for (const scene of scenes) solves += (await observe(scene)).solves;
  expect(solves).toBe(254);
});
