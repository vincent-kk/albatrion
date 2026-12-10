import { createCorpus } from './corpus/createCorpus';
import type { CorpusScene } from './corpus/types';
import {
  type EqualButNewObservation,
  observeEqualButNew,
} from './equality/observeEqualButNew';

/** Scene 1's identity-only changes outside the record (row-backed split), judged strictly. */
export const UNRECORDED: Readonly<Record<string, readonly string[]>> = {
  'scene 3 subtree reset': [
    '3 /other <- 1 solve 1 /scope value strictly equal',
    '3 /other <- 1 solve 1 /scope output strictly equal',
    '3 /other <- 1 solve 1 /scope localOutput strictly equal',
  ],
  'scene 5 flags and a reset predicate in authored order c, a, b': [
    '1 /u <- "unrelated" solve 1 /o value strictly equal',
    '1 /u <- "unrelated" solve 1 /o output strictly equal',
    '1 /u <- "unrelated" solve 1 /o localOutput strictly equal',
    '2 context change solve 1 /o value strictly equal',
    '2 context change solve 1 /o output strictly equal',
    '2 context change solve 1 /o localOutput strictly equal',
  ],
};

export const corpus = createCorpus();

export const observations = new Map<string, Promise<EqualButNewObservation>>();

/** Run one scene once; later tests reuse its observation. */
export const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeEqualButNew(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};
