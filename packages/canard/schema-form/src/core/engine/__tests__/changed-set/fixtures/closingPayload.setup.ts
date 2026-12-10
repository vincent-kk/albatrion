import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type TerminalObservation,
  observeTerminal,
} from './terminal/observeTerminal';

export const corpus = createCorpus();

export const observations = new Map<string, Promise<TerminalObservation>>();

/** Run one scene once, sampling `/c`; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeTerminal(scene, { sampled: ['/c'] });
    observations.set(scene.name, observation);
  }
  return observation;
};
