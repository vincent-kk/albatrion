import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type CandidateObservation,
  observeCandidates,
} from './fullWalk/observeCandidates';

export const corpus = createCorpus();

export const observations = new Map<string, Promise<CandidateObservation>>();

/** Run one scene once; later tests reuse the observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeCandidates(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
