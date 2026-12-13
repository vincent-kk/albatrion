import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type FullWalkObservation,
  observeFullWalk,
} from './fullWalk/observeFullWalk';

export const corpus = createCorpus();

export const observations = new Map<string, Promise<FullWalkObservation>>();

/** Run one scene once with every perturbation; later tests reuse the observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeFullWalk(scene, { perturbs: true });
    observations.set(scene.name, observation);
  }
  return observation;
};
