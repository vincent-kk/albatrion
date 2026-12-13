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

describe('delivered changed records against the phase sequence of design 4', () => {
  for (const scene of [...corpus, ...createDeliveryScenes()].filter((scene) => !isScaleScene(scene))) {
    const refuted = REFUTATIONS[scene.name];
    it(`${refuted ? 'refutes design 4: the delivery order differs from the phase sequence in' : 'the delivery follows the phase sequence in'} ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual(refuted ?? []);
    });
  }
});

it('lists the deliveries no labelled member reaches', async () => {
  const unlabelled: string[] = [];
  for (const scene of [...corpus, ...createDeliveryScenes()])
    for (const line of (await observe(scene)).unlabelled)
      unlabelled.push(`${scene.name} ${line}`);
  expect(unlabelled).toEqual([]);
});

it('labels the phases of the added scenes', async () => {
  const totals: Record<string, number> = {};
  for (const scene of createDeliveryScenes())
    for (const [phase, count] of Object.entries((await observe(scene)).phases))
      totals[phase] = (totals[phase] ?? 0) + count;
  // No scene reaches the children, root, cleared-interaction or misfit phase as a first mention.
  expect(totals).toEqual({ changed: 51, 'reset scope': 10, suspended: 3 });
});
