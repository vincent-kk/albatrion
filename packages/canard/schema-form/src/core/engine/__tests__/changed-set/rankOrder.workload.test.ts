// Design 3 section 4 scene 2: walk order is rank order. On corpus K the iteration order of
// view.fields, view.injects, view.resetInteraction, the flag evaluation hosts and the delivery's
// changed records is compared with comparePosition over the ranks of the solved readings.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { REFUTATIONS, corpus, observe } from './fixtures/rankOrder.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

describe('iteration order against rank order', () => {
  for (const scene of corpus.filter((scene) => isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    if (refuted)
      it(`refutes design 3: the delivery's changed records are not in rank order in ${scene.name}`, async () => {
        expect((await observe(scene)).mismatches).toEqual(refuted);
      });
    else
      it(`every observed collection is in rank order in ${scene.name}`, async () => {
        expect((await observe(scene)).mismatches).toEqual([]);
      });
  }
});

it('checks every collection on a nonempty member list somewhere in the corpus', async () => {
  const totals: Record<string, number> = {};
  for (const scene of corpus)
    for (const [collection, size] of Object.entries(
      (await observe(scene)).checked,
    ))
      totals[collection] = (totals[collection] ?? 0) + size;
  expect(totals).toEqual({
    fields: 10_522,
    injects: 12,
    resetInteraction: 3,
    // D140: a flag is called only when what it reads changed, so fewer calls are checked.
    'flag hosts': 10,
    'delivery changed': 1_497,
  });
});
