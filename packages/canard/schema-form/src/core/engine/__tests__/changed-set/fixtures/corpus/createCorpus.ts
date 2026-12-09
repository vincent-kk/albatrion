import { createAddedScenes } from './createAddedScenes';
import { createFactsScenes } from './factsScenes';
import { createScaleScenes } from './scaleScenes';
import type { CorpusScene } from './types';

/**
 * Corpus K of design 3: the ten scale scenarios at size 64, the facts scenes and the added scenes.
 * @param flagLog - Receives the probe arguments of scene 5's form
 * @returns Every scene, each with a unique name
 */
export function createCorpus(flagLog: unknown[] = []): CorpusScene[] {
  return [
    ...createScaleScenes(),
    ...createFactsScenes(),
    ...createAddedScenes(flagLog),
  ];
}
