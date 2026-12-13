import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type DeliveryPhaseObservation,
  observeDeliveryPhases,
} from './delivery/observeDeliveryPhases';

/** Deliveries whose order differs from the design's sequence, by scene. */
// The reset scope is listed breadth first (advanceLoadInteractionEpochs appends each record's
// children to the set it iterates), not in walk order as section 2.3 states.
export const REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'delivery nested reset scope': [
    '2 /scope resetSubtree(): trunk /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/a/a1 (reset scope), /scope/b/b1 (reset scope), / (changed); design /scope (reset scope), /scope/a (reset scope), /scope/a/a1 (reset scope), /scope/b (reset scope), /scope/b/b1 (reset scope), / (changed)',
  ],
  'delivery misfit lamps inside a reset scope': [
    '2 /scope resetSubtree(): trunk /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/c (reset scope), /scope/b/b1 (reset scope), / (changed); design /scope (reset scope), /scope/a (reset scope), /scope/b (reset scope), /scope/b/b1 (reset scope), /scope/c (reset scope), / (changed)',
  ],
};

export const corpus = createCorpus();

export const observations = new Map<string, Promise<DeliveryPhaseObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeDeliveryPhases(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
