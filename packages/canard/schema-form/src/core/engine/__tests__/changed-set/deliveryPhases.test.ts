// Design 4 section 5 scene c: the delivery phases. Every changed record of every publication
// member is labelled with the phase whose code added it; the sequence design 4 section 2.3
// states (phases in order, each in walk order over its view, members in call order, a record at
// its first mention) is compared with the delivered changedNodes on corpus K.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createDeliveryScenes } from './fixtures/delivery/createDeliveryScenes';
import {
  type DeliveryPhaseObservation,
  observeDeliveryPhases,
} from './fixtures/delivery/observeDeliveryPhases';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/delivery/installPhaseProbe'));

/** Deliveries whose order differs from the design's sequence, by scene. */
// The reset scope is listed breadth first (advanceLoadInteractionEpochs appends each record's
// children to the set it iterates), not in walk order as section 2.3 states.
const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'delivery nested reset scope': [
    '2 /scope resetSubtree(): trunk /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/a/a1 (reset scope), /scope/b/b1 (reset scope), / (changed); design /scope (reset scope), /scope/a (reset scope), /scope/a/a1 (reset scope), /scope/b (reset scope), /scope/b/b1 (reset scope), / (changed)',
  ],
  'delivery misfit lamps inside a reset scope': [
    '2 /scope resetSubtree(): trunk /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/c (reset scope), /scope/b/b1 (reset scope), / (changed); design /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/b/b1 (reset scope), /scope/c (reset scope), / (changed)',
  ],
};

/** Records delivered per phase and deliveries compared over corpus K. */
const TOTALS = {
  deliveries: 118,
  changed: 1_471,
  'reset scope': 20,
  strategy: 4,
  'group children': 2,
};

const corpus = createCorpus();
const observations = new Map<string, Promise<DeliveryPhaseObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeDeliveryPhases(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('delivered changed records against the phase sequence of design 4', () => {
  for (const scene of [...corpus, ...createDeliveryScenes()]) {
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
