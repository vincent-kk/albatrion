// Design 4 section 5 scene c: the delivery phases. Every changed record of every publication
// member is labelled with the phase whose code added it; the sequence design 4 section 2.3
// states (phases in order, each in walk order over its view, members in call order, a record at
// its first mention) is compared with the delivered changedNodes on corpus K.
import { describe, expect, it, vi } from 'vitest';

import { createDeliveryScenes } from './fixtures/delivery/createDeliveryScenes';
import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { REFUTATIONS, corpus, observe } from './fixtures/deliveryPhases.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/delivery/installPhaseProbe'));

/** Records delivered per phase and deliveries compared over corpus K. */
const TOTALS = {
  deliveries: 118,
  changed: 1_471,
  'reset scope': 20,
  strategy: 4,
  'group children': 2,
};

describe('delivered changed records against the phase sequence of design 4', () => {
  for (const scene of [...corpus, ...createDeliveryScenes()].filter((scene) => isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: the delivery order differs from the phase sequence in' : 'the delivery follows the phase sequence in'} ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual(refuted ?? []);
    });
  }
});

it('labels the records of every delivery of the corpus', async () => {
  const totals: Record<string, number> = { deliveries: 0 };
  for (const scene of corpus) {
    const { deliveries, phases } = await observe(scene);
    totals.deliveries += deliveries;
    for (const [phase, count] of Object.entries(phases))
      totals[phase] = (totals[phase] ?? 0) + count;
  }
  expect(totals).toEqual(TOTALS);
});
