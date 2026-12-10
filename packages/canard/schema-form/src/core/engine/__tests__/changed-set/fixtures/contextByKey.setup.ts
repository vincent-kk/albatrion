import {
  type ContextObservation,
  observeContext,
} from './context/observeContext';
import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';

export const corpus = createCorpus();

export const observations = new Map<string, Promise<ContextObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeContext(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
